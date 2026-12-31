import { Canvas, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { CameraControls } from "./CameraControls.jsx";
import { Earth } from "./Earth.jsx";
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

export default function Globe({ data, theme }) {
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
      <CameraControls />
      <Earth theme={theme} />
      <Planes data={data} theme={theme} />
      <PlaneTicker />
    </Canvas>
  );
}
