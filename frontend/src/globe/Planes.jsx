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
import { buildPlanes, correctionLeft, MAX_GLIDE_SECONDS } from "./planeData.js";
import { groundPerPixel, planeLift } from "./view.js";

const LARGEST_PIXELS = 32;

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
      uLift: { value: 0 },
      uColor: { value: new Color(COLORS.plane) },
      uSelectedColor: { value: new Color(COLORS.selectedPlane) },
      uSelected: { value: -1 }, // position in the list, or -1 for none
      uOpacity: { value: 1 }, // the others fade while one is selected
    },
    vertexShader: /* glsl */ `
      uniform float uNow, uCorrection, uSize, uMinExtra, uLift;
      attribute vec3 aStart, aHeading, aCorrection;
      attribute float aAngularSpeed, aSeenAt;
      uniform int uSelected;
      varying float vSelected;

      void main() {
        float elapsed = clamp(uNow - aSeenAt, 0.0, ${MAX_GLIDE_SECONDS.toFixed(1)});
        float angle = aAngularSpeed * elapsed;

        // Follow the curve of the globe, easing out any earlier error. The
        // angle is tiny, and this is steadier than the GPU's own sin and cos.
        float sine = angle - angle * angle * angle / 6.0;
        float drop = angle * angle / 2.0; // 1 - cosine
        vec3 moved = aHeading * sine - aStart * drop + aCorrection * uCorrection;
        vec3 up = normalize(aStart + moved);
        vec3 ahead = aHeading * (1.0 - drop) - aStart * sine;
        vec3 right = normalize(cross(ahead, up));
        vec3 forward = cross(up, right);

        bool selected = gl_InstanceID == uSelected;
        vSelected = selected ? 1.0 : 0.0;

        // The selected plane is bigger and sits just above the rest.
        float size = selected ? max(uSize * 1.8, uSize + uMinExtra) : uSize;
        float lift = selected ? uLift * 1.5 : uLift;

        // Measured from the camera, so planes don't shake up close.
        vec3 offset = (aStart - cameraPosition) + moved + up * lift
          + (right * position.x + forward * position.y) * size;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * offset, 1.0);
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
    const { uNow, uCorrection, uSize, uMinExtra, uLift } = material.uniforms;

    uNow.value = now;
    uCorrection.value = correctionLeft(now - updatedAt.current);
    uLift.value = planeLift(camera);

    // Icons grow with the globe, but more slowly, so busy areas open up as
    // you zoom in: from about 4 pixels up to a comfortable maximum.
    const ground = groundPerPixel(camera, size);
    const pixels = Math.min(Math.max(0.4 * ground ** -0.45, 4), LARGEST_PIXELS);
    uSize.value = (pixels / 2) * ground;
    uMinExtra.value = 5 * ground; // stays easy to spot when zoomed out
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
