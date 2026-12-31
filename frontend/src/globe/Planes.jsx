import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
} from "three";
import { COLORS } from "./colors.js";
import { clockSeconds } from "../lib/clock.js";
import { buildPlanes, MAX_GLIDE_SECONDS } from "./planeData.js";

const CORRECTION_SECONDS = 2.5;

// Right half of a plane seen from above, nose up. The left half is mirrored.
const OUTLINE = [
  [0, 1], [0.12, 0.78], [0.13, 0.3], [0.95, -0.18], [0.95, -0.36],
  [0.13, -0.12], [0.1, -0.62], [0.38, -0.84], [0.38, -0.98], [0, -0.88],
];

function createPlaneShape() {
  const left = OUTLINE.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
  const shape = new Shape();
  [...OUTLINE, ...left].forEach(([x, y], i) =>
    i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)
  );
  return new ShapeGeometry(shape);
}

// Every plane is a copy of one shape, drawn together in a single call.
// Between updates the GPU works out where each has flown to.
function createMaterial() {
  return new ShaderMaterial({
    transparent: true, // so planes can be drawn after the land dots
    uniforms: {
      uNow: { value: 0 },
      uCorrection: { value: 0 },
      uSize: { value: 0.01 },
      uMinExtra: { value: 0 },
      uColor: { value: new Color(COLORS.plane) },
      uSelectedColor: { value: new Color(COLORS.selectedPlane) },
      uSelected: { value: -1 }, // position in the list, or -1 for none
      uOpacity: { value: 1 }, // the others fade while one is selected
    },
    vertexShader: /* glsl */ `
      uniform float uNow, uCorrection, uSize, uMinExtra;
      attribute vec3 aStart, aHeading, aCorrection;
      attribute float aAngularSpeed, aSeenAt;
      uniform int uSelected;
      varying float vSelected;

      void main() {
        float elapsed = clamp(uNow - aSeenAt, 0.0, ${MAX_GLIDE_SECONDS.toFixed(1)});
        float angle = aAngularSpeed * elapsed;

        // Follow the curve of the globe, easing out any earlier error.
        vec3 up = normalize(
          aStart * cos(angle) + aHeading * sin(angle) + aCorrection * uCorrection
        );
        vec3 ahead = aHeading * cos(angle) - aStart * sin(angle);
        vec3 right = normalize(cross(ahead, up));
        vec3 forward = cross(up, right);

        bool selected = gl_InstanceID == uSelected;
        vSelected = selected ? 1.0 : 0.0;

        // The selected plane is bigger and sits just above the rest.
        float size = selected ? max(uSize * 1.8, uSize + uMinExtra) : uSize;
        float altitude = selected ? 1.006 : 1.004;
        vec3 world = up * altitude + (right * position.x + forward * position.y) * size;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor, uSelectedColor;
      uniform float uOpacity;
      varying float vSelected;
      void main() {
        gl_FragColor = vSelected > 0.5
          ? vec4(uSelectedColor, 1.0)
          : vec4(uColor, uOpacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

function createGeometry(shape, planes) {
  const list = [...planes.values()];
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(shape.index);
  geometry.setAttribute("position", shape.attributes.position);
  geometry.instanceCount = list.length;

  const add = (name, size, read) => {
    const data = new Float32Array(list.length * size);
    list.forEach((plane, i) => data.set(size === 1 ? [read(plane)] : read(plane), i * size));
    geometry.setAttribute(name, new InstancedBufferAttribute(data, size));
  };

  add("aStart", 3, (p) => p.start);
  add("aHeading", 3, (p) => p.heading);
  add("aCorrection", 3, (p) => p.correction);
  add("aAngularSpeed", 1, (p) => p.angularSpeed);
  add("aSeenAt", 1, (p) => p.seenAt);

  return geometry;
}

// `planes` is a ref shared with the camera, flight path and click handling.
export function Planes({ aircraft, planes, selectedId }) {
  const invalidate = useThree((state) => state.invalidate);
  const mesh = useRef(null);
  const updatedAt = useRef(0);
  const shape = useMemo(createPlaneShape, []);
  const material = useMemo(createMaterial, []);

  useEffect(() => {
    if (!aircraft) return undefined;

    const now = clockSeconds();
    planes.current = buildPlanes(aircraft, planes.current, now);
    updatedAt.current = now;

    const geometry = createGeometry(shape, planes.current);
    mesh.current.geometry = geometry;
    mesh.current.visible = true;
    invalidate();

    // Free the old GPU memory once newer data replaces this.
    return () => geometry.dispose();
  }, [aircraft, planes, shape, invalidate]);

  // Runs after new data too, because a plane's place in the list changes.
  useEffect(() => {
    const ids = planes.current ? [...planes.current.keys()] : [];
    const index = selectedId ? ids.indexOf(selectedId) : -1;
    material.uniforms.uSelected.value = index;
    material.uniforms.uOpacity.value = index >= 0 ? 0.45 : 1;
    invalidate();
  }, [aircraft, selectedId, planes, material, invalidate]);

  useFrame(({ camera, size }) => {
    const now = clockSeconds();
    const { uNow, uCorrection, uSize, uMinExtra } = material.uniforms;

    const progress = Math.min((now - updatedAt.current) / CORRECTION_SECONDS, 1);
    uNow.value = now;
    uCorrection.value = (1 - progress) ** 3;
    if (progress < 1) invalidate();

    // Icons grow with the globe, but more slowly, so busy areas open up as
    // you zoom in: about 4 pixels on a phone, up to 19 at the closest zoom.
    const height = camera.position.length() - 1;
    const worldPerPixel =
      (2 * Math.tan((camera.fov * Math.PI) / 360) * height) / size.height;
    const pixels = Math.max(0.4 * (1 / worldPerPixel) ** 0.45, 4);
    uSize.value = (pixels / 2) * worldPerPixel;
    uMinExtra.value = 5 * worldPerPixel; // stays easy to spot when zoomed out
  });

  // Three.js can't tell that the shader moves planes, so it mustn't skip them.
  return (
    <mesh
      ref={mesh}
      material={material}
      renderOrder={2}
      visible={false}
      frustumCulled={false}
    />
  );
}
