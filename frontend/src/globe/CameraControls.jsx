import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { clockSeconds } from "../lib/clock.js";
import { interpolate, toVector } from "../lib/geo.js";
import { positionAt } from "./planeData.js";

const START = toVector(24, 40); // Europe, Africa and Asia in view
const CLOSEST = 1.25;
const GLIDE_MS = 1100;

// How far back the camera must be for the globe to fit the free space.
function fitDistance(fov, size, inset) {
  const free = Math.min(size.width - inset.left, size.height - inset.bottom);
  const halfAngle = Math.atan(
    (Math.tan((fov * Math.PI) / 360) * free) / size.height
  );
  return 1.18 / Math.sin(halfAngle);
}

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, amount) => a + (b - a) * amount;

// `inset` is the space covered by the details panel, in pixels. The globe
// glides to the middle of whatever is left.
export function CameraControls({ planes, selectedId, inset }) {
  const { camera, gl, invalidate } = useThree();
  const size = useThree((state) => state.size);
  const controls = useRef(null);
  const glide = useRef(null);
  const shift = useRef({ x: 0, y: 0 });
  const fit = useRef(0);

  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.enablePan = false;
    orbit.enableDamping = true;
    orbit.minDistance = CLOSEST;
    orbit.zoomSpeed = 0.7;
    orbit.autoRotateSpeed = 0.35;
    orbit.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onStart = () => {
      orbit.autoRotate = false;
      // Let the person take over, but still finish moving the globe aside.
      if (glide.current) glide.current.turn = null;
    };
    const redraw = () => invalidate();
    orbit.addEventListener("start", onStart);
    orbit.addEventListener("change", redraw);
    controls.current = orbit;

    return () => {
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, gl, invalidate]);

  // Glide when a plane is selected, the panel closes or the window resizes.
  useEffect(() => {
    const orbit = controls.current;
    const nextFit = fitDistance(camera.fov, size, inset);
    const nextShift = { x: inset.left / 2, y: -inset.bottom / 2 };

    if (!fit.current) {
      // First time: go straight there.
      camera.position.set(...START).multiplyScalar(nextFit);
      fit.current = nextFit;
      orbit.maxDistance = nextFit;
      invalidate();
      return;
    }

    const distance = camera.position.length();
    const showingWholeGlobe = distance > fit.current * 0.98;
    const plane = planes.current?.get(selectedId);
    if (plane) orbit.autoRotate = false;

    glide.current = {
      startedAt: performance.now(),
      shiftFrom: { ...shift.current },
      shiftTo: nextShift,
      turn: {
        from: camera.position.clone().normalize().toArray(),
        to: plane ? positionAt(plane, clockSeconds()) : null,
        distanceFrom: distance,
        distanceTo: showingWholeGlobe ? nextFit : Math.min(distance, nextFit),
      },
    };
    orbit.maxDistance = Math.max(distance, nextFit);
    fit.current = nextFit;
    invalidate();
  }, [selectedId, inset, size, planes, camera, invalidate]);

  useFrame((_, delta) => {
    const orbit = controls.current;
    const move = glide.current;

    if (move) {
      const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const time = (performance.now() - move.startedAt) / GLIDE_MS;
      const progress = instant ? 1 : Math.min(Math.max(time, 0), 1);
      const amount = ease(progress);

      shift.current = {
        x: mix(move.shiftFrom.x, move.shiftTo.x, amount),
        y: mix(move.shiftFrom.y, move.shiftTo.y, amount),
      };

      // Sliding the view is cheap; resizing the canvas would stutter.
      const { width, height } = size;
      camera.setViewOffset(
        width, height, -shift.current.x, -shift.current.y, width, height
      );

      if (move.turn) {
        const { from, to, distanceFrom, distanceTo } = move.turn;
        const direction = to ? interpolate(from, to, amount) : from;
        camera.position
          .set(...direction)
          .multiplyScalar(mix(distanceFrom, distanceTo, amount));
      }

      if (progress === 1) {
        glide.current = null;
        orbit.maxDistance = fit.current;
      }
      invalidate();
    }

    // Turn more slowly up close, so dragging follows the finger.
    orbit.rotateSpeed = Math.min((camera.position.length() - 1) * 0.35, 0.8);
    // After a pause the first frame can be very long; don't jump.
    orbit.update(Math.min(delta, 0.05));
  });

  return null;
}
