import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { CameraControls } from "./CameraControls.jsx";
import { Earth } from "./Earth.jsx";
import { FlightPath } from "./FlightPath.jsx";
import { PlanePicker } from "./PlanePicker.jsx";
import { Planes } from "./Planes.jsx";

// Frames are only drawn when something changes, which saves battery. Planes
// move slowly on screen, so a few frames a second is enough for them.
function PlaneTicker() {
  const { camera, invalidate } = useThree();

  useEffect(() => {
    let tick = 0;
    const timer = setInterval(() => {
      tick += 1;
      const zoomedIn = camera.position.length() < 2;
      if (!document.hidden && (zoomedIn || tick % 10 === 0)) invalidate();
    }, 50);
    return () => clearInterval(timer);
  }, [camera, invalidate]);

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
