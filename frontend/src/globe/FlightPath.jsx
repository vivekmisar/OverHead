import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { clockSeconds } from "../lib/clock.js";
import { curvePath, toVector } from "../lib/geo.js";
import { COLORS } from "./colors.js";
import { positionAt } from "./planeData.js";

const DRAW_SECONDS = 1.2;
const ALTITUDE = 1.003; // above the land, below the planes

// Draws the route flown so far, ending at the plane itself.
export function FlightPath({ path, planes, selectedId }) {
  const invalidate = useThree((state) => state.invalidate);
  const startedAt = useRef(0);

  const line = useMemo(() => {
    const material = new LineMaterial({
      color: COLORS.path,
      linewidth: 2,
      transparent: true,
      depthWrite: false,
    });
    const object = new Line2(new LineGeometry(), material);
    object.renderOrder = 1.5;
    object.frustumCulled = false;
    object.visible = false;
    return object;
  }, []);

  useEffect(() => {
    line.visible = false;
    invalidate();

    const plane = planes.current?.get(selectedId);
    if (!path || !plane) return undefined;

    const points = path.map((p) => toVector(p.latitude, p.longitude));
    points.push(positionAt(plane, clockSeconds()));

    const geometry = new LineGeometry();
    geometry.setPositions(
      curvePath(points).flatMap((p) => p.map((value) => value * ALTITUDE))
    );
    geometry.userData.segments = geometry.instanceCount;
    geometry.instanceCount = 0;

    line.geometry = geometry;
    line.visible = true;
    startedAt.current = clockSeconds();
    invalidate();

    return () => geometry.dispose();
  }, [path, selectedId, planes, line, invalidate]);

  useFrame(() => {
    const plane = planes.current?.get(selectedId);
    if (!line.visible || !plane) return;

    // Keep the end of the line attached to the moving plane.
    const now = clockSeconds();
    const { data } = line.geometry.attributes.instanceEnd;
    const end = positionAt(plane, now).map((value) => value * ALTITUDE);
    data.array.set(end, data.array.length - 3);
    data.needsUpdate = true;

    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const progress = instant
      ? 1
      : Math.min((now - startedAt.current) / DRAW_SECONDS, 1);
    const eased = 1 - (1 - progress) ** 3;
    line.geometry.instanceCount = Math.ceil(
      line.geometry.userData.segments * eased
    );
    if (progress < 1) invalidate();
  });

  return <primitive object={line} />;
}
