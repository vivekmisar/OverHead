import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { pickPlane } from "./pickPlane.js";
import { clockSeconds } from "../lib/clock.js";

// Fingers are less precise than a mouse.
const MOUSE_RADIUS = 12;
const TOUCH_RADIUS = 26;
const MAX_CLICK_MOVEMENT = 6;

// Calls onSelect with the clicked plane, or null for a click on empty space.
export function PlanePicker({ planes, onSelect }) {
  const { camera, gl, get } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;
    let pressed = null;
    let hoverFrame = 0;

    function pick(event) {
      if (!planes.current) return null;

      const box = canvas.getBoundingClientRect();
      const radius = event.pointerType === "mouse" ? MOUSE_RADIUS : TOUCH_RADIUS;
      return pickPlane(
        planes.current,
        clockSeconds(),
        camera,
        get().size,
        event.clientX - box.left,
        event.clientY - box.top,
        radius
      );
    }

    function onPointerDown(event) {
      // A second finger means a pinch, not a tap.
      pressed = event.isPrimary ? { x: event.clientX, y: event.clientY } : null;
    }

    function onPointerUp(event) {
      if (!pressed || !event.isPrimary) return;

      const moved = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y);
      pressed = null;
      if (moved <= MAX_CLICK_MOVEMENT) onSelect(pick(event));
    }

    function onPointerMove(event) {
      if (event.pointerType !== "mouse" || event.buttons) return;
      cancelAnimationFrame(hoverFrame);
      hoverFrame = requestAnimationFrame(() => {
        canvas.style.cursor = pick(event) ? "pointer" : "grab";
      });
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointermove", onPointerMove);

    return () => {
      cancelAnimationFrame(hoverFrame);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointermove", onPointerMove);
    };
  }, [camera, gl, get, planes, onSelect]);

  return null;
}
