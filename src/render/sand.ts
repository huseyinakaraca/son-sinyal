import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, Vector4,
} from 'three';
import { coordinateRandom } from '../world/terrain';

// A seamless, mipmapped height tint for fine wind ripples, cross-ripples, micro-cracks, and mineral grains.
function sandGrain(seed: number): DataTexture {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let z = 0; z < size; z++) {
    const v = 2 * Math.PI * z / size;
    for (let x = 0; x < size; x++) {
      const u = 2 * Math.PI * x / size;
      const wind = Math.sin(u * 2 + v * 2) + 0.61 * Math.sin(u * 3 - v * 2);
      const phase = v * 13 - u * 4 + wind;
      const crossPhase = u * 9 + v * 5 + 0.55 * Math.cos(u * 2 - v * 3);
      const drift = 0.5 + Math.sin(u + v) * 0.25 + Math.cos(u * 2 - v) * 0.25;
      const ripple = Math.sin(phase) + Math.cos(phase * 2) * 0.48 + Math.sin(crossPhase) * 0.22;
      const crackWave = Math.abs(Math.sin(u * 4 + Math.sin(v * 3) * 0.7) * Math.cos(v * 3 + Math.sin(u * 2) * 0.6));
      const crack = crackWave < 0.045 ? -28 * (1 - crackWave / 0.045) : 0;
      const grain = coordinateRandom(x, z, seed + 312);
      const light = Math.max(85, Math.min(252,
        206 + drift * ripple * 22 + 34 * (grain - 0.5) + crack - (grain < 0.022 ? 78 : grain > 0.985 ? -18 : 0),
      ));
      const offset = (z * size + x) * 4;
      pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = light;
      pixels[offset + 3] = 255;
    }
  }
  const map = new DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function sandMaterial(seed: number, rover: Vector4, anisotropy = 1): MeshStandardMaterial {
  const map = sandGrain(seed);
  map.anisotropy = Math.max(1, anisotropy);
  const material = new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 1, map,
  });
  // Contact shading is evaluated on the surface itself, including on steep slopes.
  material.onBeforeCompile = shader => {
    shader.uniforms.rover = { value: rover };
    shader.vertexShader = `
      uniform vec4 rover;
      varying vec2 localGround;
    ` + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vec2 ground = (modelMatrix * vec4(position, 1.)).xz;
      vec2 delta = ground - rover.xy;
      localGround = mat2(rover.z, rover.w, -rover.w, rover.z) * delta;
      vMapUv = ground / 9.0;
    `);
    shader.fragmentShader = 'varying vec2 localGround;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 q = abs(localGround);
        float occlusion = 1.0 - smoothstep(0.44, 1.18, length(q / vec2(1.64, 2.31)));
        vec2 contact = q - vec2(1.12, floor(q.y / 1.26 + 0.5) * 1.26);
        float wheel = (1.0 - smoothstep(0.03, 0.52, length(contact))) * step(q.y, 1.89);
        diffuseColor.rgb *= (1.0 - occlusion * 0.7) * (1.0 - wheel * 0.86);
      `);
  };
  return material;
}
