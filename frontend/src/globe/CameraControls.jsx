import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { toVector } from "../lib/geo.js";

const START = toVector(24, 40); // Europe, Africa and Asia in view
const CLOSEST = 1.25;

// How far back the camera must be for the globe to fit the screen.
function fitDistance(fov, aspect) {
  const halfHeight = Math.tan((fov * Math.PI) / 360);
  const halfAngle = Math.atan(halfHeight * Math.min(aspect, 1));
  return 1.18 / Math.sin(halfAngle);
}

export function CameraControls() {
  const { camera, gl, invalidate } = useThree();
  const aspect = useThree((state) => state.size.width / state.size.height);
  const controls = useRef(null);
  const placed = useRef(false);

  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.enablePan = false;
    orbit.enableDamping = true;
    orbit.minDistance = CLOSEST;
    orbit.autoRotateSpeed = 0.35;
    orbit.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;

    const stopRotating = () => {
      orbit.autoRotate = false;
    };
    const redraw = () => invalidate();
    orbit.addEventListener("start", stopRotating);
    orbit.addEventListener("change", redraw);
    controls.current = orbit;

    return () => {
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, gl, invalidate]);

  // Refit when the window changes shape, e.g. when a phone is rotated.
  useEffect(() => {
    const distance = fitDistance(camera.fov, aspect);
    controls.current.maxDistance = distance;

    if (!placed.current) {
      camera.position.set(...START).multiplyScalar(distance);
      placed.current = true;
    }
    invalidate();
  }, [aspect, camera, invalidate]);

  useFrame((_, delta) => {
    const orbit = controls.current;
    // Turn more slowly up close, so dragging follows the finger.
    orbit.rotateSpeed = Math.min((camera.position.length() - 1) * 0.35, 0.8);
    orbit.zoomSpeed = 0.7;
    // After a pause the first frame can be very long; don't jump.
    orbit.update(Math.min(delta, 0.05));
  });

  return null;
}
