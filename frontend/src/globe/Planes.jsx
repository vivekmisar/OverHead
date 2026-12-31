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
import { PALETTES } from "./palettes.js";
import { buildPlanes, clockSeconds, MAX_GLIDE_SECONDS } from "./planeData.js";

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
      uLow: { value: new Color() },
      uHigh: { value: new Color() },
    },
    vertexShader: /* glsl */ `
      uniform float uNow, uCorrection, uSize;
      attribute vec3 aStart, aHeading, aCorrection;
      attribute float aAngularSpeed, aSeenAt, aAltitude;
      varying float vAltitude;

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

        vec3 world = up * 1.004 + (right * position.x + forward * position.y) * uSize;
        vAltitude = aAltitude;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow, uHigh;
      varying float vAltitude;
      void main() {
        gl_FragColor = vec4(mix(uLow, uHigh, vAltitude), 1.0);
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
  add("aAltitude", 1, (p) => p.altitude);

  return geometry;
}

export function Planes({ data, theme }) {
  const invalidate = useThree((state) => state.invalidate);
  const mesh = useRef(null);
  const planes = useRef(null);
  const updatedAt = useRef(0);
  const shape = useMemo(createPlaneShape, []);
  const material = useMemo(createMaterial, []);

  useEffect(() => {
    material.uniforms.uLow.value.set(PALETTES[theme].planeLow);
    material.uniforms.uHigh.value.set(PALETTES[theme].planeHigh);
    invalidate();
  }, [theme, material, invalidate]);

  useEffect(() => {
    if (!data) return undefined;

    const now = clockSeconds();
    planes.current = buildPlanes(data, planes.current, now);
    updatedAt.current = now;

    const geometry = createGeometry(shape, planes.current);
    mesh.current.geometry = geometry;
    mesh.current.visible = true;
    invalidate();

    // Free the old GPU memory once newer data replaces this.
    return () => geometry.dispose();
  }, [data, shape, invalidate]);

  useFrame(({ camera, size }) => {
    const now = clockSeconds();
    const { uNow, uCorrection, uSize } = material.uniforms;

    const progress = Math.min((now - updatedAt.current) / CORRECTION_SECONDS, 1);
    uNow.value = now;
    uCorrection.value = (1 - progress) ** 3;
    if (progress < 1) invalidate();

    // Icons grow with the globe, but more slowly, so busy areas open up as
    // you zoom in: about 5 pixels on a phone, up to 22 at the closest zoom.
    const height = camera.position.length() - 1;
    const worldPerPixel =
      (2 * Math.tan((camera.fov * Math.PI) / 360) * height) / size.height;
    const pixels = Math.max(0.46 * (1 / worldPerPixel) ** 0.45, 4.5);
    uSize.value = (pixels / 2) * worldPerPixel;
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
