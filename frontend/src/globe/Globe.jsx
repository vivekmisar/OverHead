import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { CameraControls } from "./CameraControls.jsx";
import { Earth } from "./Earth.jsx";
import { FlightPath } from "./FlightPath.jsx";
import { PlanePicker } from "./PlanePicker.jsx";
import { Planes } from "./Planes.jsx";
import { groundPerPixel } from "./view.js";
import { EARTH_RADIUS_METERS } from "../lib/geo.js";

const AIRLINER_SPEED = 250 / EARTH_RADIUS_METERS;

// Frames are only drawn when something changes, which saves battery. Seen
// from far away planes hardly move, so two frames a second are plenty. Closer
// in, there are enough frames for a plane to move a tenth of a pixel in each.
function PlaneTicker() {
  const { camera, get, invalidate } = useThree();

  useEffect(() => {
    let timer = 0;
    let frame = 0;

    function tick() {
      if (!document.hidden) invalidate();
      const rate = (10 * AIRLINER_SPEED) / groundPerPixel(camera, get().size);

      if (rate >= 30) frame = requestAnimationFrame(tick);
      else timer = setTimeout(tick, 1000 / Math.max(rate, 2));
    }

    tick();
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [camera, get, invalidate]);

  return null;
}

export default function Globe({ aircraft, selectedId, path, inset, onSelect }) {
  // Every plane by ICAO24 code. Kept in a ref because the scene reads it many
  // times a second. Planes fills it in, so Planes must come first below.
  const planes = useRef(null);

  return (
    <Canvas
      flat
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: 32, near: 0.01, far: 20 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      role="img"
      aria-label="Globe showing the live positions of aircraft"
      style={{ touchAction: "none" }}
    >
      <Earth />
      <Planes aircraft={aircraft} planes={planes} selectedId={selectedId} />
      <FlightPath path={path} planes={planes} selectedId={selectedId} />
      <CameraControls planes={planes} selectedId={selectedId} inset={inset} />
      <PlanePicker planes={planes} onSelect={onSelect} />
      <PlaneTicker />
    </Canvas>
  );
}
