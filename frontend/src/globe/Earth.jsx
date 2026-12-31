import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferGeometry, Color, Float32BufferAttribute, ShaderMaterial, Vector3 } from "three";
import { sunDirection, toLatLon, toVector } from "../lib/geo.js";
import {
  createDetail,
  detailAt,
  dotDiameter,
  FULL_AFTER,
  indexCoastline,
  levelsNeeded,
} from "./landDetail.js";
import landRows from "./landDots.json";
import { decodeLand } from "./landGrid.js";
import { COLORS } from "./colors.js";
import { cameraHeight, groundPerPixel } from "./view.js";

const MIN_DOT = 1.25; // smaller dots flicker, so they fade instead

// Fades from day to night across the twilight zone.
const daylight = /* glsl */ `
  float daylight(vec3 normal, vec3 sun) {
    return smoothstep(-0.18, 0.12, dot(normal, sun));
  }
`;

function createOcean(sun) {
  return new ShaderMaterial({
    uniforms: { uSun: sun, uDay: { value: new Color(COLORS.oceanDay) }, uNight: { value: new Color(COLORS.oceanNight) } },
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
      uDay: { value: new Color(COLORS.landDay) },
      uNight: { value: new Color(COLORS.landNight) },
      uDiameter: { value: 1 },
      uCameraHeight: { value: 1 },
      uDetail: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uDiameter, uCameraHeight, uDetail;
      attribute float aBirth; // the zoom level at which this dot appears
      varying vec3 vNormal;
      varying float vFacing, vFade;
      void main() {
        vNormal = normalize(position);
        // Measured from the camera, because positions on the whole globe are
        // too coarse for the GPU up close and would make the dots shake.
        vec3 offset = position - cameraPosition;
        vec3 view = mat3(viewMatrix) * offset;
        vFacing = dot(normalize(-offset), vNormal);
        gl_Position = projectionMatrix * vec4(view, 1.0);

        float grown = aBirth < 0.5 ? 1.0
          : smoothstep(0.0, ${FULL_AFTER.toFixed(4)}, uDetail - aBirth + 1.0);
        float size = uDiameter * grown * uCameraHeight / -view.z;
        gl_PointSize = max(size, ${MIN_DOT.toFixed(2)});
        vFade = min(size / ${MIN_DOT.toFixed(2)}, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uDay, uNight;
      varying vec3 vNormal;
      varying float vFacing, vFade;
      ${daylight}
      void main() {
        float edge = length(gl_PointCoord - 0.5);
        float soft = fwidth(edge);
        float alpha = 1.0 - smoothstep(0.5 - soft, 0.5, edge);
        alpha *= vFade * smoothstep(0.0, 0.35, vFacing); // fade towards the horizon
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(mix(uNight, uDay, daylight(normalize(vNormal), uSun)), alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

function createDots(positions, births) {
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setAttribute("aBirth", new Float32BufferAttribute(births, 1));
}

function createLandGeometry() {
  const positions = decodeLand(landRows).flatMap(([lat, lon]) =>
    toVector(lat, lon)
  );

  return createDots(positions, new Float32Array(positions.length / 3));
}

// How far from the middle of the view the ground stays visible, in degrees.
function visibleRadius(camera, size) {
  const height = cameraHeight(camera);
  const { offsetX = 0, offsetY = 0 } = camera.view ?? {};
  const pixels = Math.hypot(
    size.width / 2 + Math.abs(offsetX),
    size.height / 2 + Math.abs(offsetY)
  );
  const angle = Math.atan((pixels * groundPerPixel(camera, size)) / height);
  const reach = (1 + height) * Math.sin(angle);
  const radians =
    reach < 1 ? Math.asin(reach) - angle : Math.acos(1 / (1 + height));
  return (radians * 180) / Math.PI;
}

// Finer land dots around the middle of the view, rebuilt as it moves.
function LandDetail({ material }) {
  const invalidate = useThree((state) => state.invalidate);
  const points = useRef(null);
  const built = useRef(null);
  const coast = useRef({ loading: false, crossingsAt: null });

  useEffect(() => {
    const mesh = points.current;
    return () => mesh.geometry.dispose();
  }, []);

  useFrame(({ camera, size }) => {
    const levels = levelsNeeded(detailAt(groundPerPixel(camera, size)));
    points.current.visible = levels > 0 && built.current !== null;
    if (levels === 0) return;

    // The coastline is only downloaded once someone zooms in.
    if (!coast.current.crossingsAt) {
      if (coast.current.loading) return;
      coast.current.loading = true;
      import("./coastline.json")
        .then(({ default: rings }) => {
          coast.current.crossingsAt = indexCoastline(rings);
          invalidate();
        })
        .catch(() => {
          coast.current.loading = false; // try again on a later frame
        });
      return;
    }

    const radius = visibleRadius(camera, size);
    const [latitude, longitude] = toLatLon(camera.position.toArray());
    const last = built.current;
    if (last && last.levels >= levels) {
      const moved =
        (camera.position.angleTo(last.direction) * 180) / Math.PI;
      if (moved + radius <= last.radius) return;
    }

    // Build past the edges, so small movements don't need a rebuild.
    const wider = Math.min(radius * 1.25, 90);
    const { positions, births } = createDetail(
      coast.current.crossingsAt, latitude, longitude, wider, levels
    );
    points.current.geometry.dispose();
    points.current.geometry = createDots(positions, births);
    points.current.visible = true;
    built.current = {
      levels,
      radius: wider,
      direction: camera.position.clone().normalize(),
    };
  });

  return (
    <points
      ref={points}
      material={material}
      renderOrder={1}
      visible={false}
      frustumCulled={false}
    />
  );
}

export function Earth() {
  const invalidate = useThree((state) => state.invalidate);

  // One sun shared by both materials, so they always agree.
  const sun = useMemo(() => ({ value: new Vector3() }), []);
  const ocean = useMemo(() => createOcean(sun), [sun]);
  const land = useMemo(() => createLand(sun), [sun]);
  const landGeometry = useMemo(createLandGeometry, []);

  useFrame(({ camera, size, viewport }) => {
    const ground = groundPerPixel(camera, size);
    land.uniforms.uDiameter.value = dotDiameter(ground) * viewport.dpr;
    land.uniforms.uCameraHeight.value = cameraHeight(camera);
    land.uniforms.uDetail.value = detailAt(ground);
  });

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
      <LandDetail material={land} />
    </>
  );
}
