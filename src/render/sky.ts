import {
  BackSide, Color, DataTexture, LinearFilter, Mesh, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { coordinateRandom } from '../world/terrain';

export const horizon = new Color(0xe2a282);

// Cylindrical horizon profile. Three rows of distant peaks/mesas are drawn behind the playable terrain.
function skyline(seed: number): DataTexture {
  const width = 2048;
  const data = new Uint8Array(width * 4);
  const peaks = Array.from({ length: 64 }, (_, i) => {
    const angle = i * 2 * Math.PI / 64;
    const random = (channel: number) => coordinateRandom(i, channel, seed + 935);
    const height = 0.036 + random(0) ** 2 * 0.135;
    return {
      angle: angle + (random(1) - 0.5) * 0.09,
      height: Math.abs(Math.sin(angle)) < 0.28 ? height * 0.5 : height,
      plateau: 0.008 + random(2) * 0.068,
      slope: 1.1 + random(3) * 6.2,
      layer: i % 4 === 0 ? 0 : i % 3 === 0 ? 1 : 2,
    };
  });
  for (let i = 0; i < width; i++) {
    const angle = i / width * Math.PI * 2;
    let extreme = 0.042;
    let far = 0.028;
    let near = 0.014;
    let shade = 0.5;
    for (const peak of peaks) {
      const delta = angle - peak.angle;
      const distance = Math.min(Math.abs(delta), Math.PI * 2 - Math.abs(delta));
      const outside = Math.max(0, distance - peak.plateau);
      const bluff = Math.max(peak.height - outside * peak.slope, peak.height * 0.56 - outside * 0.49);
      if (peak.layer === 0) extreme = Math.max(extreme, bluff * 1.18 + 0.012);
      else if (peak.layer === 1) far = Math.max(far, bluff);
      else if (bluff > near) {
        near = bluff;
        shade = Math.sin(delta) > 0 ? 0.24 : 0.68;
      }
    }
    const ridges = Math.sin(37 * angle) * 0.006 + Math.sin(87 * angle) * 0.0025 + Math.sin(142 * angle) * 0.001;
    const crags = Math.sin(29 * angle + 1.2) * 0.01 + Math.sin(67 * angle) * 0.004;
    const ledge = coordinateRandom(Math.floor(i / 5), 17, seed);
    data[i * 4] = (far + ridges + Math.sin(angle * 19) * 0.012) * 1100;
    data[i * 4 + 1] = (near + ridges * 0.48 + ledge * 0.003) * 1100;
    data[i * 4 + 2] = (shade + ledge * 0.26) * 255;
    data[i * 4 + 3] = Math.min(255, Math.max(0, (extreme + crags) * 1100));
  }
  const texture = new DataTexture(data, width, 1);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function makeSky(seed: number) {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: horizon.clone() },
      biomeTint: { value: new Color(0.61, 0.304, 0.204) },
      daylight: { value: 1 },
      zenith: { value: new Color(0x316785) },
      sunDirection: { value: new Vector3(-0.27, 0.122, -1).normalize() },
      skyline: { value: skyline(seed) },
    },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 biomeTint;
      uniform float daylight;
      uniform vec3 zenith;
      uniform vec3 sunDirection;
      uniform sampler2D skyline;
      varying vec3 ray;
      void main() {
        vec3 direction = normalize(ray);
        float height = direction.y;
        float angle = atan(direction.x, -direction.z);
        vec4 ridge = texture2D(skyline, vec2(angle / 6.283185, 0.5));
        float towardSun = max(dot(direction, sunDirection), 0.0);
        vec3 haze = mix(horizon, vec3(1.0, 0.584, 0.341), daylight);
        vec3 color = mix(haze, zenith, smoothstep(0.0, 0.21, height));
        color = mix(color, zenith * 0.37, smoothstep(0.3, 0.9, height));

        // Atmospheric limb and faint bands of a neighbouring planet.
        vec3 offset = direction - normalize(vec3(0.535, 0.166, -1.0));
        float radial = length(offset) / 0.095;
        float limb = 1.0 - smoothstep(0.988, 1.002, radial);
        float sunlit = smoothstep(-0.07, 0.09, -offset.x + offset.y * 0.48);
        float bands = 0.035 * sin((offset.y + 0.29 * offset.x) * 283.0);
        color = mix(color, vec3(0.98, 0.76, 0.55) * (0.75 + bands), limb * sunlit * 0.81);
        color += vec3(0.4, 0.24, 0.14) * sunlit * limb * smoothstep(0.925, 1.0, radial);

        float sun = smoothstep(-0.08, 0.04, sunDirection.y);
        color += sun * vec3(0.75, 0.335, 0.1) * pow(towardSun, 24.0);
        color += sun * vec3(1.75, 0.82, 0.21) * pow(towardSun, 270.0);
        color += sun * vec3(6.5, 4.3, 1.9) * smoothstep(0.99947, 0.99955, towardSun);
        float extreme = smoothstep(-0.001, 0.001, ridge.a * 0.232 - height);
        float distant = smoothstep(-0.001, 0.001, ridge.r * 0.232 - height);
        float close = smoothstep(-0.001, 0.001, ridge.g * 0.232 - height);
        vec3 amber = vec3(0.29, 0.118, 0.045) * pow(towardSun, 14.0);
        color = mix(color, mix(haze, biomeTint * 1.08, 0.42) + amber * 0.55, extreme);
        color = mix(color, biomeTint + amber, distant);
        vec3 rock = mix(biomeTint * 0.48, biomeTint * 0.86, ridge.b);
        color = mix(color, rock + amber, close);
        vec3 night = mix(vec3(.018,.029,.069), vec3(.002,.005,.021), smoothstep(0.0, 0.5, height));
        night += vec3(.08,.12,.19) * limb * (0.37 + sunlit * .58 + bands);
        night = mix(night, vec3(.019,.026,.054), extreme);
        night = mix(night, vec3(.014,.019,.042), distant);
        night = mix(night, vec3(.003,.006,.017) * (1.0 + ridge.b), close);
        color = mix(night, color, max(daylight, sun * pow(towardSun, 28.0)));
        color = mix(horizon, color, smoothstep(-0.022, 0.094, height));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new Mesh(new SphereGeometry(244, 24, 12), material);
  sky.renderOrder = 1;
  sky.frustumCulled = false;
  return sky;
}
