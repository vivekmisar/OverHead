import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { clockSeconds } from "../lib/clock.js";
import { interpolate, toLatLon, toVector } from "../lib/geo.js";
import { positionAt } from "./planeData.js";
import { groundAt, groundPerPixel } from "./view.js";

const START = { latitude: 24, longitude: 40 }; // Europe, Africa and Asia
const LOWEST = 0.0012; // about 8 km up, where airliners visibly fly past
const MAX_LATITUDE = 85;
const GLIDE_MS = 1100;
const AUTO_ROTATE = -2.1; // degrees per second
const WHEEL_SPEED = 0.0022;
const PINCH_SPEED = 0.012; // trackpad pinches arrive as tiny wheel steps
const DRAG_THRESHOLD = 6; // pixels, so a click isn't taken for a drag

// How far back the camera must be for the globe to fit the free space.
function fitHeight(fov, size, inset) {
  const free = Math.min(size.width - inset.left, size.height - inset.bottom);
  const halfAngle = Math.atan(
    (Math.tan((fov * Math.PI) / 360) * free) / size.height
  );
  return 1.18 / Math.sin(halfAngle) - 1;
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, amount) => a + (b - a) * amount;
const toDegrees = (radians) => (radians * 180) / Math.PI;
const wrap = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;
const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

// The camera always looks straight down at a point on the globe. Zooming
// changes its height by a percentage, so it feels the same at every distance.
//
// `inset` is the space covered by a side panel, in pixels. The globe glides
// to the middle of whatever is left.
export function CameraControls({ planes, selectedId, inset }) {
  const { camera, gl, get, invalidate } = useThree();
  const size = useThree((state) => state.size);
  const view = useRef(null);

  if (!view.current) {
    view.current = {
      ...START,
      height: 0, // set once the canvas size is known
      highest: 0,
      shift: { x: 0, y: 0 },
      spin: { latitude: 0, longitude: 0 }, // degrees per second after a drag
      zoom: null, // { height, x, y, ground } while zooming
      glide: null,
      autoRotate: !reducedMotion(),
      following: false, // keeps the selected plane on screen
    };
  }

  useEffect(() => {
    const v = view.current;
    const canvas = gl.domElement;
    const pointers = new Map();
    let dragging = false;
    let movedAt = 0;

    // Drags stick to the pointer: one pixel moves the ground by one pixel.
    function pan(dx, dy, seconds) {
      const degrees = toDegrees(groundPerPixel(camera, get().size));
      const north = dy * degrees;
      const east =
        (-dx * degrees) / Math.cos((v.latitude * Math.PI) / 180);
      v.latitude += north;
      v.longitude += east;
      placeCamera(camera, v);

      if (seconds > 0) {
        // Average out uneven pointer events for the glide after letting go.
        v.spin.latitude = mix(v.spin.latitude, north / seconds, 0.4);
        v.spin.longitude = mix(v.spin.longitude, east / seconds, 0.4);
      }
    }

    function takeOver() {
      v.autoRotate = false;
      v.spin = { latitude: 0, longitude: 0 };
      // Keep moving the globe aside for the panel, but stop turning it.
      if (v.glide) v.glide.turn = null;
    }

    function local(event) {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    }

    function onPointerDown(event) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { ...local(event), start: local(event) });
      dragging = pointers.size > 1;
      movedAt = event.timeStamp;
      v.zoom = null;
      takeOver();
    }

    function onPointerMove(event) {
      const before = pointers.get(event.pointerId);
      if (!before) return;

      const now = local(event);
      if (!dragging) {
        const moved = Math.hypot(now.x - before.start.x, now.y - before.start.y);
        if (moved <= DRAG_THRESHOLD) return;
        dragging = true;
        // Start from here, so passing the threshold doesn't cause a jump.
        pointers.set(event.pointerId, { ...now, start: before.start });
        v.following = false;
        return;
      }

      const seconds = (event.timeStamp - movedAt) / 1000;
      movedAt = event.timeStamp;
      const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
      pointers.set(event.pointerId, { ...now, start: before.start });

      if (other) {
        // Two fingers: the ground between them follows their midpoint.
        const spread = Math.hypot(before.x - other.x, before.y - other.y);
        const nextSpread = Math.hypot(now.x - other.x, now.y - other.y);
        const x = (before.x + other.x) / 2;
        const y = (before.y + other.y) / 2;
        const ground = v.following ? null : groundAt(camera, get().size, x, y);
        v.height = clamp(
          (v.height * Math.max(spread, 1)) / Math.max(nextSpread, 1),
          LOWEST,
          v.highest
        );
        placeCamera(camera, v);
        if (ground) {
          holdGround(camera, get().size, v, {
            ground,
            x: (now.x + other.x) / 2,
            y: (now.y + other.y) / 2,
          });
        }
      } else {
        pan(now.x - before.x, now.y - before.y, seconds);
      }
      invalidate();
    }

    function onPointerUp(event) {
      if (!pointers.delete(event.pointerId)) return;
      // Holding still before letting go means stop, and so does a pinch.
      if (!dragging || pointers.size || event.timeStamp - movedAt > 80 || reducedMotion()) {
        v.spin = { latitude: 0, longitude: 0 };
      }
      if (!pointers.size) dragging = false;
      invalidate();
    }

    function onWheel(event) {
      event.preventDefault();
      takeOver();
      const pixels = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY;
      const speed = event.ctrlKey ? PINCH_SPEED : WHEEL_SPEED;
      const step = clamp(pixels, -150, 150) * speed;
      const { x, y } = local(event);

      v.zoom = {
        height: clamp(
          (v.zoom?.height ?? v.height) * Math.exp(step),
          LOWEST,
          v.highest
        ),
        x,
        y,
        // Zoom towards the pointer, or towards the plane being followed.
        ground: v.following ? null : groundAt(camera, get().size, x, y),
      };
      invalidate();
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [camera, gl, get, invalidate]);

  // Glide when a plane is selected, a panel opens or the window resizes.
  useEffect(() => {
    const v = view.current;
    const highest = fitHeight(camera.fov, size, inset);
    const shift = { x: inset.left / 2, y: -inset.bottom / 2 };

    if (!v.height) {
      // First time: go straight there.
      v.height = highest;
      v.highest = highest;
      placeCamera(camera, v);
      invalidate();
      return;
    }

    const showingWholeGlobe = v.height > v.highest * 0.98;
    const plane = planes.current?.get(selectedId);
    if (plane) v.autoRotate = false;
    v.zoom = null;
    v.spin = { latitude: 0, longitude: 0 };

    v.glide = {
      startedAt: performance.now(),
      shiftFrom: { ...v.shift },
      shiftTo: shift,
      turn: {
        from: toVector(v.latitude, v.longitude),
        to: plane ? positionAt(plane, clockSeconds()) : null,
        heightFrom: v.height,
        heightTo: showingWholeGlobe ? highest : Math.min(v.height, highest),
      },
    };
    v.highest = highest;
    invalidate();
  }, [selectedId, inset, size, planes, camera, invalidate]);

  useEffect(() => {
    view.current.following = selectedId !== null;
  }, [selectedId]);

  // Negative priority: move the camera before anything else reads it.
  useFrame((_, delta) => {
    const v = view.current;
    const seconds = Math.min(delta, 0.05); // the first frame after a pause is long
    let moving = false;

    if (v.glide) {
      const time = (performance.now() - v.glide.startedAt) / GLIDE_MS;
      const progress = reducedMotion() ? 1 : clamp(time, 0, 1);
      const amount = ease(progress);
      const { shiftFrom, shiftTo, turn } = v.glide;

      v.shift.x = mix(shiftFrom.x, shiftTo.x, amount);
      v.shift.y = mix(shiftFrom.y, shiftTo.y, amount);

      // Sliding the view is cheap; resizing the canvas would stutter.
      const { width, height } = size;
      camera.setViewOffset(width, height, -v.shift.x, -v.shift.y, width, height);

      if (turn) {
        if (turn.to) {
          [v.latitude, v.longitude] = toLatLon(
            interpolate(turn.from, turn.to, amount)
          );
        }
        v.height = turn.heightFrom * (turn.heightTo / turn.heightFrom) ** amount;
      }
      if (progress === 1) v.glide = null;
      moving = true;
    }

    if (v.zoom) {
      const left = Math.log(v.zoom.height / v.height);
      const done = Math.abs(left) < 0.001;
      v.height = done
        ? v.zoom.height
        : v.height * Math.exp(left * (1 - Math.exp(-seconds * 10)));
      placeCamera(camera, v);
      if (v.zoom.ground) holdGround(camera, size, v, v.zoom);
      if (done) v.zoom = null;
      moving = true;
    }

    // Keep turning briefly after a drag, slowing to a stop.
    if (v.spin.latitude || v.spin.longitude) {
      v.latitude += v.spin.latitude * seconds;
      v.longitude += v.spin.longitude * seconds;
      const slower = Math.exp(-seconds * 5);
      v.spin.latitude *= slower;
      v.spin.longitude *= slower;

      const pixels =
        Math.hypot(v.spin.latitude, v.spin.longitude) /
        toDegrees(groundPerPixel(camera, size));
      if (pixels < 2) v.spin = { latitude: 0, longitude: 0 };
      moving = true;
    }

    if (v.autoRotate) {
      v.longitude += AUTO_ROTATE * seconds;
      moving = true;
    }

    // Let the selected plane fly, but never off the screen.
    const plane = planes.current?.get(selectedId);
    if (v.following && plane && !v.glide?.turn) {
      const target = positionAt(plane, clockSeconds());
      const centre = toVector(v.latitude, v.longitude);
      const distance = Math.hypot(...target.map((value, i) => value - centre[i]));
      const free = Math.min(size.width - inset.left, size.height - inset.bottom);
      const allowed = free * 0.2 * groundPerPixel(camera, size);
      if (distance > allowed) {
        [v.latitude, v.longitude] = toLatLon(
          interpolate(centre, target, 1 - allowed / distance)
        );
      }
    }

    placeCamera(camera, v);
    if (moving) invalidate();
  }, -1);

  return null;
}

function placeCamera(camera, view) {
  view.latitude = clamp(view.latitude, -MAX_LATITUDE, MAX_LATITUDE);
  view.longitude = wrap(view.longitude);

  camera.position
    .set(...toVector(view.latitude, view.longitude))
    .multiplyScalar(1 + view.height);
  camera.lookAt(0, 0, 0);
  camera.near = Math.min(0.01, view.height * 0.2);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

// Turns the globe until a point on the ground is back under a point on the
// canvas. Each try lands closer, and two are enough.
function holdGround(camera, size, view, { ground, x, y }) {
  const [latitude, longitude] = toLatLon(ground);

  for (let i = 0; i < 2; i += 1) {
    const under = groundAt(camera, size, x, y);
    if (!under) return;
    const [nowLatitude, nowLongitude] = toLatLon(under);
    view.latitude += latitude - nowLatitude;
    view.longitude += wrap(longitude - nowLongitude);
    placeCamera(camera, view);
  }
}
