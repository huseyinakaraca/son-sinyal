import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial } from 'three';
import { WEATHER_SPECS, type WeatherKind } from '../game/weatherConfig';
import type { BiomeId } from '../world/biomes';

export interface BiomeAmbientStyle {
  colorHex: number;
  countScale: number;
  opacity: number;
  windX: number;
  windY: number;
  windZ: number;
  pointSize: number;
}

const BIOME_AMBIENT: Record<BiomeId, BiomeAmbientStyle> = {
  kizil: { colorHex: 0xdfb28b, countScale: 0.11, opacity: 0.17, windX: 3.2, windY: -0.35, windZ: 1.0, pointSize: 2.8 },
  kristal: { colorHex: 0x6ff5ff, countScale: 0.12, opacity: 0.24, windX: 0.8, windY: 1.15, windZ: 0.6, pointSize: 3.0 },
  kara: { colorHex: 0xc97b49, countScale: 0.12, opacity: 0.22, windX: 1.6, windY: 0.85, windZ: 0.9, pointSize: 2.7 },
  kuzey: { colorHex: 0xe6f5ff, countScale: 0.135, opacity: 0.26, windX: 2.8, windY: -1.65, windZ: 1.2, pointSize: 3.2 },
};

export function biomeAmbientStyle(biome: BiomeId): BiomeAmbientStyle {
  return BIOME_AMBIENT[biome];
}

export class WeatherFx {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly positions: BufferAttribute;
  private readonly speeds: Float32Array;
  private readonly capacity: number;
  private activeCount = 0;
  private seed = 4242;
  private currentKind: WeatherKind = 'sandstorm';
  private currentBiome: BiomeId = 'kizil';
  private readonly tint = new Color(0xd99b6c);
  private readonly stormTint = new Color(0xd99b6c);

  constructor(maxParticles = 240) {
    this.capacity = maxParticles;
    this.positions = new BufferAttribute(new Float32Array(maxParticles * 3), 3).setUsage(DynamicDrawUsage);
    this.speeds = new Float32Array(maxParticles);

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.positions);
    for (let i = 0; i < maxParticles; i++) {
      this.positions.setXYZ(i, (this.rand() - 0.5) * 44, this.rand() * 14, (this.rand() - 0.5) * 44);
      this.speeds[i] = 0.7 + this.rand() * 0.9;
    }

    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        tint: { value: this.tint },
        opacity: { value: 0 },
        pointSize: { value: 3.5 },
      },
      vertexShader: `
        uniform float pointSize;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(pointSize * 24.0 / max(-mv.z, 1.0), 1.5, 9.0);
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        uniform float opacity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(tint, opacity * (1.0 - d * 2.0));
        }
      `,
    });

    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  private rand(): number {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x >>> 0;
    return this.seed / 4_294_967_296;
  }

  update(kind: WeatherKind, intensity: number, centerX: number, centerY: number, centerZ: number, dt: number, lowQuality: boolean, biome: BiomeId = 'kizil'): void {
    this.points.visible = true;
    const amb = biomeAmbientStyle(biome);
    const maxAllowed = lowQuality ? Math.floor(this.capacity * 0.35) : this.capacity;
    const minAmbient = lowQuality ? Math.max(8, Math.floor(maxAllowed * 0.16)) : Math.max(18, Math.floor(this.capacity * amb.countScale));

    if (intensity <= 0.03) {
      this.currentBiome = biome;
      this.tint.lerp(this.stormTint.setHex(amb.colorHex), Math.min(1, dt * 3));
      this.activeCount = Math.min(maxAllowed, minAmbient);
      this.points.geometry.setDrawRange(0, this.activeCount);
      this.points.material.uniforms.opacity.value = lowQuality ? amb.opacity * 0.8 : amb.opacity;
      this.points.material.uniforms.pointSize.value = amb.pointSize;

      for (let i = 0; i < this.activeCount; i++) {
        const s = this.speeds[i];
        let x = this.positions.getX(i) + amb.windX * s * dt;
        let y = this.positions.getY(i) + amb.windY * s * dt;
        let z = this.positions.getZ(i) + amb.windZ * s * dt;
        if (x - centerX > 22) x -= 44;
        if (x - centerX < -22) x += 44;
        if (z - centerZ > 22) z -= 44;
        if (z - centerZ < -22) z += 44;
        if (y - centerY < -2) y += 16;
        if (y - centerY > 14) y -= 16;
        this.positions.setXYZ(i, x, y, z);
      }
      this.positions.needsUpdate = true;
      return;
    }

    if (kind !== this.currentKind || biome !== this.currentBiome) {
      this.currentKind = kind;
      this.currentBiome = biome;
    }
    this.stormTint.setHex(WEATHER_SPECS[kind].colorHex);
    this.tint.lerp(this.stormTint, Math.min(1, dt * 4));

    this.activeCount = Math.max(minAmbient, Math.floor(maxAllowed * intensity));
    this.points.geometry.setDrawRange(0, this.activeCount);
    const stormOpacity = Math.min(0.65, intensity * (lowQuality ? 0.45 : 0.62));
    this.points.material.uniforms.opacity.value = Math.max(amb.opacity, stormOpacity);
    this.points.material.uniforms.pointSize.value = kind === 'blizzard' ? 4.2 : kind === 'emp' ? 3.2 : 3.6;

    const windX = amb.windX + ((kind === 'emp' ? 2.5 : kind === 'blizzard' ? 11 : 16) - amb.windX) * intensity;
    const windY = amb.windY + ((kind === 'emp' ? 3.5 : kind === 'blizzard' ? -7.5 : -2.2) - amb.windY) * intensity;
    const windZ = amb.windZ + ((kind === 'emp' ? 1.5 : 4.5) - amb.windZ) * intensity;

    for (let i = 0; i < this.activeCount; i++) {
      const s = this.speeds[i];
      let x = this.positions.getX(i) + windX * s * dt;
      let y = this.positions.getY(i) + windY * s * dt;
      let z = this.positions.getZ(i) + windZ * s * dt;
      if (x - centerX > 22) x -= 44;
      if (x - centerX < -22) x += 44;
      if (z - centerZ > 22) z -= 44;
      if (z - centerZ < -22) z += 44;
      if (y - centerY < -2) y += 16;
      if (y - centerY > 14) y -= 16;
      this.positions.setXYZ(i, x, y, z);
    }
    this.positions.needsUpdate = true;
  }
}
