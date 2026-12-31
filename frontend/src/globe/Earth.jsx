import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferGeometry, Color, Float32BufferAttribute, ShaderMaterial, Vector3 } from "three";
import { sunDirection, toVector } from "../lib/geo.js";
import landRows from "./landDots.json";
import { decodeLand } from "./landGrid.js";
import { PALETTES } from "./palettes.js";

// Fades from day to night across the twilight zone.
const daylight = /* glsl */ `
  float daylight(vec3 normal, vec3 sun) {
    return smoothstep(-0.18, 0.12, dot(normal, sun));
  }
`;

function createOcean(sun) {
  return new ShaderMaterial({
    uniforms: { uSun: sun, uDay: { value: new Color() }, uNight: { value: new Color() } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uDay, uNight;
      varying vec3 vNormal;
      ${daylight}
      void main() {
        gl_FragColor = vec4(mix(uNight, uDay, daylight(normalize(vNormal), uSun)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function createLand(sun) {
  return new ShaderMaterial({
    transparent: true,
    // Dots are flat squares, so the curved surface would cut into them.
    // The shader hides the far side of the globe instead.
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uSun: sun,
      uDay: { value: new Color() },
      uNight: { value: new Color() },
      uHeight: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uHeight; // canvas height in real pixels
      varying vec3 vNormal;
      varying float vFacing;
      void main() {
        vNormal = normalize(position);
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vFacing = dot(normalize(cameraPosition - position), vNormal);
        gl_Position = projectionMatrix * view;
        // Dots keep their real size on the globe, so they grow with zoom.
        float size = 0.0088 * projectionMatrix[1][1] * uHeight * 0.5 / -view.z;
        gl_PointSize = max(size, 1.5);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uDay, uNight;
      varying vec3 vNormal;
      varying float vFacing;
      ${daylight}
      void main() {
        float edge = length(gl_PointCoord - 0.5);
        float soft = fwidth(edge);
        float alpha = 1.0 - smoothstep(0.5 - soft, 0.5, edge);
        alpha *= smoothstep(0.0, 0.35, vFacing); // fade towards the horizon
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(mix(uNight, uDay, daylight(normalize(vNormal), uSun)), alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

function createLandGeometry() {
  const positions = decodeLand(landRows).flatMap(([lat, lon]) =>
    toVector(lat, lon)
  );

  return new BufferGeometry().setAttribute(
    "position",
    new Float32BufferAttribute(positions, 3)
  );
}

export function Earth({ theme }) {
  const invalidate = useThree((state) => state.invalidate);
  const height = useThree((state) => state.size.height * state.viewport.dpr);

  // One sun shared by both materials, so they always agree.
  const sun = useMemo(() => ({ value: new Vector3() }), []);
  const ocean = useMemo(() => createOcean(sun), [sun]);
  const land = useMemo(() => createLand(sun), [sun]);
  const landGeometry = useMemo(createLandGeometry, []);

  useEffect(() => {
    const palette = PALETTES[theme];
    ocean.uniforms.uDay.value.set(palette.oceanDay);
    ocean.uniforms.uNight.value.set(palette.oceanNight);
    land.uniforms.uDay.value.set(palette.landDay);
    land.uniforms.uNight.value.set(palette.landNight);
    invalidate();
  }, [theme, ocean, land, invalidate]);

  useEffect(() => {
    land.uniforms.uHeight.value = height;
    invalidate();
  }, [height, land, invalidate]);

  useEffect(() => {
    const update = () => {
      sun.value.set(...sunDirection(new Date()));
      invalidate();
    };
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [sun, invalidate]);

  return (
    <>
      <mesh material={ocean}>
        <sphereGeometry args={[1, 128, 96]} />
      </mesh>
      <points geometry={landGeometry} material={land} renderOrder={1} />
    </>
  );
}
