import {
  BufferGeometry, Color, Euler, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Quaternion, Vector3,
} from 'three';

export type Point = [number, number, number];
type Section = [height: number, halfWidth: number, front: number, rear: number, bevel: number];

export const paint = {
  shell: 0xe3dfcd, white: 0xfff6de, edge: 0xb4b4a9, alloy: 0x778384, graphite: 0x343d42,
  steel: 0x505f65, joint: 0x1c242b, black: 0x0e171d, orange: 0xff6616, oxide: 0xb13b11,
  brass: 0xffaf38, cyan: 0x73faff, lamp: 0xfff6ce, red: 0xff351b,
};

const metal = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72, metalness: 0.13 });
const luminous = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const up = new Vector3(0, 1, 0);

// Build each rigid assembly as one vertex-coloured mesh, including the small fittings.
export class Parts {
  private readonly vertices: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly color = new Color();

  face(color: number, points: Point[]): void {
    const base = this.vertices.length / 3;
    this.color.setHex(color);
    for (const point of points) {
      this.vertices.push(...point);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    for (let i = 2; i < points.length; i++) this.indices.push(base, base + i - 1, base + i);
  }

  // Rings run clockwise when seen from above, from the bottom of the part to the top.
  loft(colors: number[], rings: Point[][], closed = true): void {
    if (closed) this.face(colors[0], rings[0]);
    for (let band = 1; band < rings.length; band++) {
      const lower = rings[band - 1];
      const upper = rings[band];
      for (let i = 0; i < lower.length; i++) {
        const j = (i + 1) % lower.length;
        this.face(colors[band - 1], [lower[i], upper[i], upper[j], lower[j]]);
      }
    }
    if (closed) this.face(colors[colors.length - 1], [...rings[rings.length - 1]].reverse());
  }

  armor(x: number, colors: number[], sections: Section[]): void {
    const rings = sections.map(([y, w, f, b, cut]): Point[] => [
      [x - w + cut, y, f], [x + w - cut, y, f], [x + w, y, f + cut], [x + w, y, b - cut],
      [x + w - cut, y, b], [x - w + cut, y, b], [x - w, y, b - cut], [x - w, y, f + cut],
    ]);
    this.loft(colors, rings);
  }

  box(color: number, center: Point, size: Point, rotation?: Point): void {
    const [w, h, d] = size.map(value => value / 2);
    const frame = rotation && new Euler(...rotation);
    const rings = [-h, h].map(y => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]): Point => {
      const point = new Vector3(x, y, z);
      if (frame) point.applyEuler(frame);
      return [center[0] + point.x, center[1] + point.y, center[2] + point.z];
    }));
    this.loft([color], rings);
  }

  tube(color: number, start: Point, end: Point, radius: number, topRadius = radius, sides = 8): void {
    const axis = new Vector3(...end).sub(new Vector3(...start)).normalize();
    const rotation = new Quaternion().setFromUnitVectors(up, axis);
    const rings = [start, end].map((center, index) => {
      const r = index === 0 ? radius : topRadius;
      return Array.from({ length: sides }, (_, i): Point => {
        const a = i * Math.PI * 2 / sides;
        const point = new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(rotation);
        return [point.x + center[0], point.y + center[1], point.z + center[2]];
      });
    });
    this.loft([color], rings);
  }

  geometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.vertices, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  mesh(lit = true): Mesh {
    const mesh = new Mesh(this.geometry(), lit ? metal : luminous);
    mesh.castShadow = lit;
    mesh.receiveShadow = lit;
    return mesh;
  }
}
