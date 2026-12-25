import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial } from 'three';
import { FRONT_AXLE, HALF_TRACK, REAR_AXLE, type RoverState } from '../game/drive';
import type { BiomeId } from '../world/biomes';
import { groundHeight } from '../world/terrain';

const DUST_HEX: Record<BiomeId, number> = {
  kizil: 0xf0c294,
  kristal: 0x8be2e8,
  kara: 0x4b4244,
  kuzey: 0xdff2ff,
};

export function biomeDustHex(biome: BiomeId): number {
  return DUST_HEX[biome];
}

export class DustTrail {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly positions: BufferAttribute;
  private readonly appearance: BufferAttribute;
  private readonly ages: Float32Array;
  private readonly lifetimes: Float32Array;
  private readonly drift: Float32Array;
  private readonly targetTint = new Color(DUST_HEX.kizil);
  private next = 0;
  private emission = 0;

  constructor(private readonly capacity: number, private readonly seed: number) {
    this.positions = new BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
    this.appearance = new BufferAttribute(new Float32Array(capacity * 2), 2).setUsage(DynamicDrawUsage);
    this.ages = new Float32Array(capacity);
    this.lifetimes = new Float32Array(capacity);
    this.drift = new Float32Array(capacity * 2);

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('appearance', this.appearance);
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tint: { value: new Color(0xf0c294) }, pixelScale: { value: 1 } },
      vertexShader: `
        attribute vec2 appearance;
        uniform float pixelScale;
        varying float opacity;
        void main() {
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = clamp(appearance.y * pixelScale / max(-view.z, 0.1), 1.0, 64.0);
          opacity = appearance.x;
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        varying float opacity;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float edge = 1.0 - smoothstep(0.04, 0.5, length(uv));
          gl_FragColor = vec4(tint, opacity * edge * edge);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  resize(pixelScale: number): void {
    this.points.material.uniforms.pixelScale.value = pixelScale;
  }

  update(rover: RoverState, dt: number, biome: BiomeId = 'kizil'): void {
    this.targetTint.setHex(biomeDustHex(biome));
    (this.points.material.uniforms.tint.value as Color).lerp(this.targetTint, Math.min(1, dt * 3));
    const lifeScale = biome === 'kuzey' ? 1.2 : biome === 'kara' ? 1.1 : 1;
    let active = false;
    for (let i = 0; i < this.capacity; i++) {
      if (this.ages[i] >= this.lifetimes[i]) continue;

      active = true;
      this.ages[i] += dt;
      const age = Math.min(this.ages[i] / this.lifetimes[i], 1);
      this.positions.setXYZ(i,
        this.positions.getX(i) + this.drift[i * 2] * dt,
        this.positions.getY(i) + (0.4 + 0.45 * (1 - age)) * dt,
        this.positions.getZ(i) + this.drift[i * 2 + 1] * dt,
      );
      this.appearance.setXY(i, Math.min(age * 7, 1) * (1 - age) ** 2 * 0.39, 0.52 + age * 1.52);
    }

    const speed = Math.abs(rover.speed);
    if (speed > 1.6) {
      this.emission += (6 + speed * 1.15) * dt;
      const sin = Math.sin(rover.yaw);
      const cos = Math.cos(rover.yaw);
      const behind = rover.speed > 0 ? REAR_AXLE + 0.3 : FRONT_AXLE - 0.3;
      while (this.emission >= 1) {
        active = true;
        const i = this.next;
        const side = i % 2 === 0 ? -HALF_TRACK : HALF_TRACK;
        const x = rover.x + cos * side + sin * behind;
        const z = rover.z - sin * side + cos * behind;
        this.positions.setXYZ(i, x, groundHeight(x, z, this.seed) + 0.13, z);
        this.appearance.setXY(i, 0, 0.52);
        this.ages[i] = 0;
        this.lifetimes[i] = (0.63 + Math.random() * 0.35) * lifeScale;
        this.drift[i * 2] = 0.6 + rover.speed * sin * 0.06 + (Math.random() - 0.5) * 0.55;
        this.drift[i * 2 + 1] = rover.speed * cos * 0.06 + (Math.random() - 0.5) * 0.55;
        this.next = (i + 1) % this.capacity;
        this.emission--;
      }
    }
    this.points.visible = active;
    if (active) {
      this.positions.needsUpdate = true;
      this.appearance.needsUpdate = true;
    }
  }
}
