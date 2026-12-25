import { AdditiveBlending, BoxGeometry, DynamicDrawUsage, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, RingGeometry, ShaderMaterial, SpotLight, Vector3 } from 'three';
import { HALF_TRACK, WHEEL_RADIUS, wrapAngle, type RoverState } from '../game/drive';
import { groundHeight } from '../world/terrain';
import { Parts, paint as p, type Point } from './parts';
import { TurretModel } from './turret';
import type { InstalledModules } from '../game/upgrades';

const AXLE_SPACING = 1.26;
const up = new Vector3(0, 1, 0);

function buildCockpit(hull: Parts, lights: Parts): Mesh {
  hull.armor(0, [p.graphite, p.shell, p.edge], [
    [1.16, 0.93, -1.99, 0.32, 0.32],
    [1.39, 1.02, -1.86, 0.26, 0.31],
    [1.52, 0.94, -1.68, 0.19, 0.29],
    [1.56, 0.9, -1.61, 0.18, 0.27],
  ]);
  const canopy = new Parts();
  canopy.armor(0, [p.black], [
    [1.54, 0.9, -1.62, 0.16, 0.27],
    [2.045, 0.72, -1.04, 0.09, 0.19],
  ]);
  // A horizon reflection and a grazing highlight keep the glass legible without an environment map.
  const glass = new Mesh(canopy.geometry(), new ShaderMaterial({
    vertexShader: `
      varying vec3 world;
      varying vec3 local;
      void main() {
        local = position;
        world = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 world;
      varying vec3 local;
      void main() {
        vec3 normal = normalize(cross(dFdx(world), dFdy(world)));
        vec3 view = normalize(cameraPosition - world);
        vec3 reflected = reflect(-view, normal);
        float fresnel = pow(1.0 - max(0.0, dot(normal, view)), 3.0);
        float sky = smoothstep(-0.1, 0.45, reflected.y);
        float altitude = smoothstep(1.52, 2.08, local.y);
        float strip = local.x * 1.35 + local.y * 0.56 + local.z + reflected.x * 0.35;
        float glint = smoothstep(.77,.78,fract(strip * .65)) - smoothstep(.82,.99,fract(strip * .65));
        vec3 color = mix(vec3(.009,.021,.031), vec3(.025,.155,.197), sky * altitude);
        color += vec3(.047,.125,.14) * (fresnel + glint * altitude);
        color += vec3(.10,.21,.24) * pow(max(0., dot(reflected,normalize(vec3(-.4,.8,-.2)))), 5.);
        color *= 1. - .5 * smoothstep(1.94, 2.025, local.y);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  glass.castShadow = true;
  hull.tube(p.steel, [0, 1.55, -1.625], [0, 2.03, -1.076], 0.021, 0.021, 5);
  hull.tube(p.joint, [-0.62, 1.561, -1.617], [0.62, 1.561, -1.617], 0.029);
  hull.tube(p.steel, [-0.52, 1.602, -1.581], [-0.18, 1.588, -1.59], 0.015);
  hull.tube(p.steel, [0.52, 1.602, -1.581], [0.18, 1.588, -1.59], 0.015);
  for (const s of [-1, 1]) {
    hull.tube(p.joint, [s * 0.635, 1.54, -1.62], [s * 0.54, 2.07, -1.02], 0.045);
    hull.tube(p.shell, [s * 0.91, 1.53, -0.32], [s * 0.72, 2.06, -0.25], 0.068);
    hull.tube(p.orange, [s * 0.89, 1.54, -0.1], [s * 0.7, 2.05, -0.1], 0.096);
    hull.tube(p.graphite, [s * 0.82, 1.55, -1.43], [s * 0.69, 2.05, -0.93], 0.045);
    hull.tube(p.joint, [s * 0.9, 1.553, -1.358], [s * 0.9, 1.553, -0.073], 0.04);
    hull.box(p.joint, [s * 0.84, 1.63, -1.25], [0.19, 0.11, 0.27], [0, 0, s * 0.27]);
    lights.box(p.lamp, [s * 0.86, 1.64, -1.39], [0.118, 0.055, 0.025]);
  }
  hull.armor(0, [p.joint, p.edge, p.white], [
    [2.004, 0.745, -1.09, 0.13, 0.19],
    [2.06, 0.8, -1.14, 0.19, 0.22],
    [2.145, 0.72, -1.04, 0.16, 0.17],
  ]);
  hull.box(p.orange, [0, 2.149, -0.46], [0.24, 0.012, 1.14]);
  hull.box(p.graphite, [0, 2.085, -1.124], [0.84, 0.095, 0.08]);
  for (let i = -2; i <= 2; i++) lights.box(p.lamp, [i * 0.15, 2.087, -1.17], [0.118, 0.042, 0.02]);
  return glass;
}

function buildDeck(hull: Parts, lights: Parts): void {
  // Sunken rear service hatch, flanked by photovoltaic cassettes.
  hull.armor(0, [p.steel, p.joint, p.edge], [
    [1.22, 0.94, 0.03, 1.81, 0.19],
    [1.47, 0.94, 0.02, 1.87, 0.16],
    [1.69, 0.79, 0.07, 1.72, 0.15],
  ]);
  hull.armor(0, [p.graphite, p.orange, p.shell], [
    [1.41, 0.48, 0.48, 1.96, 0.09],
    [1.71, 0.48, 0.45, 1.96, 0.09],
    [1.84, 0.4, 0.5, 1.84, 0.07],
  ]);
  hull.box(p.steel, [0, 1.846, 1.19], [0.54, 0.018, 1.05]);
  for (let i = 0; i < 6; i++) hull.box(p.joint, [0, 1.86, 0.88 + i * 0.133], [0.42, 0.028, 0.078]);
  hull.box(p.edge, [0, 1.24, 1.91], [0.87, 0.45, 0.11]);
  hull.box(p.joint, [0, 1.56, 1.971], [0.48, 0.089, 0.044]);
  hull.box(p.alloy, [0, 1.565, 1.998], [0.375, 0.033, 0.026]);
  hull.box(p.graphite, [0, 1.29, 1.976], [0.68, 0.31, 0.045]);
  hull.box(p.black, [0, 1.29, 2.003], [0.57, 0.215, 0.02]);
  for (let i = 0; i < 3; i++) {
    hull.box(p.orange, [(i - 1) * 0.105, 1.25 + i * 0.022, 2.021], [0.067, 0.067 + i * 0.044, 0.018], [0, 0, -0.25]);
  }
  for (const s of [-1, 1]) {
    hull.box(p.orange, [s * 0.43, 1.31, 1.98], [0.088, 0.62, 0.08]);
    hull.tube(p.graphite, [s * 0.45, 1.074, 2.011], [s * 0.45, 1.074, 2.038], 0.033, 0.032, 6);
    hull.tube(p.joint, [s * 0.74, 1.191, 1.93], [s * 0.76, 0.833, 1.952], 0.044);
    hull.tube(p.steel, [s * 0.44, 0.79, 2.023], [s * 0.776, 0.866, 1.952], 0.043);
    hull.box(p.joint, [s * 0.645, 1.126, 1.959], [0.12, 0.228, 0.016]);
    for (const y of [1.07, 1.13, 1.19]) hull.box(p.alloy, [s * 0.645, y, 1.971], [0.117, 0.02, 0.019]);
    hull.box(p.joint, [s * 0.33, 1.72, 1.72], [0.071, 0.3, 0.5]);
    hull.box(p.alloy, [s * 0.33, 1.57, 1.989], [0.1, 0.12, 0.046]);
    const panelX = s * 0.862;
    hull.armor(panelX, [p.joint, p.edge], [
      [1.46, 0.408, 0.13, 1.78, 0.09],
      [1.695, 0.405, 0.14, 1.76, 0.07],
      [1.745, 0.37, 0.18, 1.72, 0.045],
    ]);
    hull.box(p.black, [panelX, 1.75, 0.95], [0.665, 0.02, 1.41]);
    for (let i = 0; i < 6; i++) {
      for (const column of [-1, 1]) {
        const cellX = panelX + column * 0.163;
        const cellZ = 0.376 + i * 0.229;
        const cell = (width: number, y: number): Point[] => [
          [cellX - width, y, cellZ - 0.104], [cellX - width, y, cellZ + 0.104],
          [cellX + width, y, cellZ + 0.104], [cellX + width, y, cellZ - 0.104],
        ];
        hull.face(i % 3 === 0 ? 0x315c86 : 0x23436d, cell(0.152, 1.765));
        hull.face(0x8098aa, cell(0.004, 1.769));
      }
    }
    // Reinforced side attachment rails with exposed locating pins.
    hull.tube(p.shell, [s * 1.255, 1.775, 0.26], [s * 1.255, 1.775, 1.66], 0.035);
    for (const z of [0.27, 1.62]) {
      hull.box(p.orange, [s * 1.258, 1.69, z], [0.105, 0.23, 0.1]);
      hull.tube(p.joint, [s * 1.29, 1.69, z], [s * 1.33, 1.69, z], 0.044, 0.044, 6);
    }
    hull.box(p.graphite, [s * 0.715, 1.415, 1.856], [0.426, 0.21, 0.16]);
    for (let i = 0; i < 3; i++) {
      lights.box(p.red, [s * (0.586 + i * 0.127), 1.44, 1.944], [0.101, 0.087, 0.025]);
    }
    lights.box(p.brass, [s * 1.095, 1.32, 1.87], [0.171, 0.052, 0.027]);
  }
}

function buildSensors(hull: Parts, lights: Parts): void {
  // Recessed roof hardpoint with a blanking plate.
  hull.tube(p.joint, [0, 2.142, -0.43], [0, 2.21, -0.43], 0.4, 0.35, 12);
  hull.tube(p.orange, [0, 2.21, -0.43], [0, 2.24, -0.43], 0.33, 0.33, 12);
  hull.tube(p.steel, [0, 2.24, -0.43], [0, 2.255, -0.43], 0.282, 0.274, 12);
  hull.tube(p.joint, [0, 2.254, -0.43], [0, 2.27, -0.43], 0.16, 0.16, 6);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * i / 3;
    const x = Math.cos(a) * 0.222;
    const z = -0.43 + Math.sin(a) * 0.222;
    hull.tube(p.edge, [x, 2.25, z], [x, 2.277, z], 0.027, 0.027, 6);
  }
  hull.tube(p.graphite, [0.61, 2.1, -0.19], [0.61, 2.35, -0.19], 0.092, 0.057);
  hull.tube(p.orange, [0.61, 2.35, -0.19], [0.61, 2.52, -0.19], 0.058, 0.058);
  hull.tube(p.graphite, [0.61, 2.52, -0.19], [0.61, 3.05, -0.083], 0.019, 0.011);
  lights.tube(p.red, [0.61, 3.043, -0.083], [0.61, 3.084, -0.08], 0.026);
  // Offset radar, with a swept reflector and a projecting feed horn.
  hull.tube(p.graphite, [-0.584, 2.1, -0.17], [-0.584, 2.4, -0.17], 0.118, 0.073);
  hull.tube(p.orange, [-0.584, 2.35, -0.17], [-0.584, 2.43, -0.17], 0.09);
  hull.tube(p.steel, [-0.56, 2.41, -0.12], [-0.625, 2.48, -0.217], 0.105, 0.29, 12);
  hull.tube(p.shell, [-0.625, 2.48, -0.217], [-0.643, 2.503, -0.248], 0.29, 0.305, 12);
  hull.tube(p.edge, [-0.643, 2.503, -0.248], [-0.649, 2.51, -0.258], 0.258, 0.24, 12);
  hull.tube(p.steel, [-0.649, 2.51, -0.258], [-0.664, 2.529, -0.283], 0.085, 0.065);
  for (const foot of [[-0.857, 2.393, -0.192], [-0.486, 2.657, -0.201], [-0.579, 2.345, -0.393]] as const) {
    hull.tube(p.graphite, [...foot], [-0.732, 2.608, -0.391], 0.009, 0.009, 4);
  }
  hull.tube(p.graphite, [-0.643, 2.503, -0.248], [-0.738, 2.612, -0.395], 0.032);
  lights.tube(p.cyan, [-0.738, 2.612, -0.395], [-0.76, 2.636, -0.428], 0.055);
}

function buildChassis(headlights: Parts): Group {
  const body = new Group();
  const hull = new Parts();
  const lights = new Parts();
  hull.armor(0, [p.steel, p.graphite, p.joint], [
    [0.47, 0.55, -1.58, 1.55, 0.15],
    [0.72, 0.75, -1.92, 1.87, 0.21],
    [1.16, 0.82, -2, 1.87, 0.24],
    [1.34, 0.91, -1.93, 1.78, 0.21],
  ]);
  for (const s of [-1, 1]) {
    for (const direction of [-1, 1]) {
      const front = direction < 0;
      const end = front ? -1.992 : 1.865;
      const start = front ? end : 0.134;
      const stop = front ? 0.097 : end;
      const pod = s * 0.998;
      hull.armor(pod, [p.joint, p.shell, p.white], [
        [1.143, 0.29, start + 0.13, stop - 0.1, 0.115],
        [1.218, 0.407, start + 0.044, stop - 0.03, 0.138],
        [1.38, 0.397, start, stop, 0.13],
        [1.509, 0.283, start + 0.165, stop - 0.092, 0.099],
      ]);
      hull.box(p.orange, [s * 1.401, 1.315, direction * 1.38], [0.021, 0.148, 0.457]);
      for (let i = 0; i < 3; i++) {
        hull.box(p.shell, [s * 1.419, 1.31, direction * (1.27 + i * 0.101)], [0.017, 0.128, 0.034], [0.33, 0, 0]);
      }
      hull.box(p.steel, [s * 1.407, 1.305, direction * 0.24], [0.025, 0.124, 0.118]);
      hull.box(p.joint, [s * 1.426, 1.31, direction * 0.24], [0.021, 0.065, 0.042]);
      hull.tube(p.steel, [s * 0.2, 0.62, direction * 1.75], [s * 0.71, 0.73, direction * 1.914], 0.079);
      hull.box(p.orange, [s * 0.53, 0.711, direction * 1.95], [0.155, 0.208, 0.119]);
      hull.box(p.black, [s * 0.53, 0.711, direction * 2.014], [0.082, 0.093, 0.029]);
    }
    hull.box(p.graphite, [s * 0.975, 1.279, -1.99], [0.578, 0.193, 0.096]);
    headlights.box(p.lamp, [s * 0.979, 1.308, -2.048], [0.442, 0.066, 0.028]);
    lights.box(p.cyan, [s * 1.164, 1.229, -2.047], [0.075, 0.088, 0.028]);
    hull.box(p.orange, [s * 1.13, 1.518, -0.975], [0.156, 0.025, 1.535]);
    hull.box(p.joint, [s * 1.07, 1.537, -0.594], [0.294, 0.06, 0.54]);
    for (let i = 0; i < 4; i++) {
      hull.box(p.alloy, [s * 1.07, 1.579, -0.78 + i * 0.124], [0.229, 0.033, 0.057], [0.35, 0, 0]);
    }
    hull.tube(p.steel, [s * 1.155, 1.504, -1.78], [s * 1.155, 1.603, -1.668], 0.038);
    hull.tube(p.steel, [s * 1.155, 1.603, -1.668], [s * 1.155, 1.603, -1.29], 0.038);
    hull.tube(p.steel, [s * 1.155, 1.603, -1.29], [s * 1.155, 1.534, -1.193], 0.038);
    for (const axle of [-AXLE_SPACING, 0, AXLE_SPACING]) {
      const z = socketOffset(axle);
      hull.tube(p.graphite, [s * 1.345, 1.277, z], [s * 1.56, 1.277, z], 0.133, 0.108);
      hull.tube(p.edge, [s * 1.574, 1.277, z], [s * 1.615, 1.277, z], 0.058, 0.058, 6);
    }
    hull.tube(p.alloy, [s * 0.69, 0.91, -1.942], [s * 0.74, 1.13, -2.01], 0.055);
    hull.box(p.edge, [s * 0.592, 1.101, 1.89], [0.23, 0.348, 0.125]);
  }
  hull.box(p.black, [0, 1.095, -1.992], [1.185, 0.31, 0.127]);
  hull.box(p.orange, [0, 1.409, -1.845], [0.282, 0.025, 0.315], [-0.695, 0, 0]);
  hull.box(p.steel, [0, 1.32, -1.924], [0.378, 0.09, 0.081], [-0.435, 0, 0]);
  lights.box(p.cyan, [0, 1.303, -1.971], [0.218, 0.03, 0.023]);
  for (let i = -4; i <= 4; i++) hull.box(p.steel, [i * 0.122, 1.096, -2.066], [0.051, 0.247, 0.064], [0, 0, -0.25]);
  hull.box(p.edge, [0, 0.815, -1.95], [0.84, 0.23, 0.113], [-0.51, 0, 0]);
  hull.box(p.graphite, [0, 0.89, 1.914], [1.5, 0.132, 0.122]);
  for (let i = -2; i <= 2; i++) hull.box(p.black, [i * 0.127, 0.886, 1.98], [0.089, 0.074, 0.025]);
  const glass = buildCockpit(hull, lights);
  buildDeck(hull, lights);
  buildSensors(hull, lights);
  body.add(hull.mesh(), lights.mesh(false), glass);
  const roof = new Object3D();
  roof.name = 'defense-mount';
  roof.position.set(0, 2.27, -0.43);
  body.add(roof);
  for (const side of [-1, 1]) {
    const rail = new Object3D();
    rail.name = side < 0 ? 'left-module' : 'right-module';
    rail.position.set(side * 1.255, 1.81, 0.96);
    body.add(rail);
  }
  return body;
}

function buildWheel(compact: boolean): Mesh {
  const wheel = new Parts();
  const rubber = 0x292c32;
  const tread = 0x393f44;
  const lugs = compact ? 12 : 16;
  const ring = (x: number, radius: number) => Array.from({ length: lugs }, (_, i): Point => {
    const a = i * Math.PI * 2 / lugs;
    return [x, Math.cos(a) * radius, -Math.sin(a) * radius];
  });
  // One continuous section from the inner sidewall to the recessed rim.
  wheel.loft([rubber, rubber, rubber, tread, p.black, p.alloy, p.alloy, p.joint], [
    ring(-0.247, 0.442), ring(-0.198, 0.512), ring(0.198, 0.512), ring(0.247, 0.445),
    ring(0.254, 0.363), ring(0.257, 0.319), ring(0.28, 0.301), ring(0.28, 0.264), ring(0.256, 0.25),
  ]);
  for (let i = 0; i < lugs; i++) {
    const angle = i * Math.PI * 2 / lugs;
    if (compact) {
      wheel.box(tread, [0, Math.cos(angle) * 0.524, Math.sin(angle) * 0.524],
        [0.46, 0.062, 0.146], [angle, 0.2, 0]);
    } else {
      for (const side of [-1, 1]) {
        const a = angle + side * 0.047;
        wheel.box(tread, [side * 0.114, Math.cos(a) * 0.524, Math.sin(a) * 0.524],
          [0.239, 0.062, 0.107], [a, -side * 0.34, 0]);
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    wheel.box(p.steel, [0.268, Math.cos(a) * 0.199, Math.sin(a) * 0.199], [0.055, 0.118, 0.055], [a, 0, 0]);
    if (!compact) wheel.box(rubber, [0.246, Math.cos(a) * 0.402, Math.sin(a) * 0.402], [0.03, 0.065, 0.117], [a, 0, 0]);
  }
  wheel.tube(p.orange, [0.255, 0, 0], [0.329, 0, 0], 0.164, 0.134, 8);
  wheel.tube(p.graphite, [0.33, 0, 0], [0.392, 0, 0], 0.099, 0.086, 6);
  wheel.tube(p.edge, [0.39, 0, 0], [0.432, 0, 0], 0.046, 0.046, 6);
  return wheel.mesh();
}

function socketOffset(axle: number): number {
  return axle + (axle > 0 ? -0.41 : 0.41);
}

function buildStrut(): Mesh {
  const shock = new Parts();
  shock.tube(p.steel, [0, 0, 0], [0, 0.27, 0], 0.075, 0.059, 6);
  shock.tube(p.edge, [0, 0.26, 0], [0, 0.63, 0], 0.035, 0.035, 6);
  shock.tube(p.orange, [0, 0.5, 0], [0, 0.94, 0], 0.061, 0.075, 6);
  for (const height of [0.48, 0.68, 0.85]) shock.tube(p.graphite, [0, height, 0], [0, height + 0.051, 0], 0.08, 0.08, 6);
  shock.tube(p.steel, [0, 0.9, 0], [0, 1.04, 0], 0.079, 0.091, 6);
  return shock.mesh();
}

export class RoverModel {
  readonly group = new Group();
  readonly turret = new TurretModel();
  private readonly body: Group;
  // Both lamps share a single unshadowed beam, aligned with chassis pitch and yaw.
  private readonly beam = new SpotLight(0xffebc4, 0, 36, 0.43, 0.65, 1.45);
  private readonly lenses = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private readonly brakeLamps = new MeshBasicMaterial({ color: 0x3a0c0c, toneMapped: false });
  private readonly chargeRing: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly chargeInner: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly chargeMotes: InstancedMesh;
  private readonly moteDummy = new Object3D();
  private readonly moduleMeshes = new Map<keyof InstalledModules, Group>();
  private nightVisionOn = false;
  private readonly wheels: {
    mount: Group;
    pivot: Group;
    spindle: Mesh;
    strut: Mesh;
    socket: Vector3;
    right: number;
    back: number;
    x: number;
    z: number;
    ground: number;
  }[] = [];
  private readonly strutDirection = new Vector3();
  private firstFrame = true;
  private bumpOffset = 0;

  constructor(compact = false) {
    const headlights = new Parts();
    this.body = buildChassis(headlights);
    this.body.getObjectByName('defense-mount')!.add(this.turret.group);
    const leftRail = this.body.getObjectByName('left-module')!;
    const rightRail = this.body.getObjectByName('right-module')!;
    const auxBat = new Group();
    const auxParts = new Parts();
    auxParts.box(p.graphite, [0, 0.14, 0], [0.24, 0.28, 0.92]);
    auxParts.box(p.cyan, [-0.13, 0.14, 0], [0.02, 0.12, 0.65]);
    auxBat.add(auxParts.mesh());
    auxBat.visible = false;
    leftRail.add(auxBat);
    this.moduleMeshes.set('auxBattery', auxBat);

    const armorGrp = new Group();
    const armorParts = new Parts();
    armorParts.box(p.steel, [0, 0.08, 0], [0.14, 0.36, 1.24]);
    armorParts.box(p.orange, [0.08, 0.08, 0], [0.03, 0.14, 0.85]);
    armorGrp.add(armorParts.mesh());
    armorGrp.visible = false;
    rightRail.add(armorGrp);
    this.moduleMeshes.set('sideArmor', armorGrp);

    const dishGrp = new Group();
    const dishParts = new Parts();
    dishParts.tube(p.graphite, [-0.58, 2.4, -0.17], [-0.58, 2.95, -0.17], 0.06, 0.05, 6);
    dishParts.tube(p.cyan, [-0.58, 2.95, -0.17], [-0.58, 3.12, -0.17], 0.14, 0.14, 8);
    dishGrp.add(dishParts.mesh(false));
    dishGrp.visible = false;
    this.body.add(dishGrp);
    this.moduleMeshes.set('radarDish', dishGrp);

    const nvGrp = new Group();
    const nvParts = new Parts();
    nvParts.box(p.cyan, [0, 2.13, -1.19], [0.76, 0.05, 0.04]);
    nvGrp.add(nvParts.mesh(false));
    nvGrp.visible = false;
    this.body.add(nvGrp);
    this.moduleMeshes.set('nightVision', nvGrp);

    const envGrp = new Group();
    const envParts = new Parts();
    envParts.box(p.alloy, [0, 1.9, 1.48], [1.45, 0.06, 0.38]);
    envParts.box(p.cyan, [0, 1.94, 1.48], [1.1, 0.03, 0.16]);
    envGrp.add(envParts.mesh(false));
    envGrp.visible = false;
    this.body.add(envGrp);
    this.moduleMeshes.set('envShield', envGrp);
    const frontLights = new Mesh(headlights.geometry(), this.lenses);
    const brakeGeo = new BoxGeometry(0.36, 0.028, 0.026);
    const brakeL = new Mesh(brakeGeo, this.brakeLamps);
    brakeL.position.set(-0.715, 1.505, 1.946);
    const brakeR = new Mesh(brakeGeo, this.brakeLamps);
    brakeR.position.set(0.715, 1.505, 1.946);
    this.beam.position.set(0, 1.308, -2.09);
    this.beam.target.position.set(0, -0.42, -13);
    this.beam.visible = false;
    this.body.add(frontLights, brakeL, brakeR, this.beam, this.beam.target);
    this.chargeRing = new Mesh(
      new RingGeometry(2.15, 2.38, 32),
      new MeshBasicMaterial({
        color: 0x66ffda,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.chargeRing.rotation.x = -Math.PI / 2;
    this.chargeRing.position.y = 0.14;
    this.chargeRing.visible = false;
    this.chargeInner = new Mesh(
      new RingGeometry(1.78, 1.92, 6, 1),
      new MeshBasicMaterial({
        color: 0x8effeb,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        wireframe: true,
      }),
    );
    this.chargeInner.rotation.x = -Math.PI / 2;
    this.chargeInner.position.y = 0.2;
    this.chargeInner.visible = false;
    this.chargeMotes = new InstancedMesh(
      new BoxGeometry(0.11, 0.28, 0.11),
      new MeshBasicMaterial({
        color: 0x7effe6,
        toneMapped: false,
        transparent: true,
        opacity: 0.85,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
      12,
    );
    this.chargeMotes.instanceMatrix.setUsage(DynamicDrawUsage);
    this.chargeMotes.visible = false;
    this.group.add(this.body, this.chargeRing, this.chargeInner, this.chargeMotes);
    const tire = buildWheel(compact);
    const piston = buildStrut();
    for (const side of [-1, 1]) {
      for (const back of [-AXLE_SPACING, 0, AXLE_SPACING]) {
        const mount = new Group();
        const pivot = new Group();
        const spindle = tire.clone();
        spindle.name = 'wheel';
        spindle.scale.x = side;
        const strut = piston.clone();
        const right = side * HALF_TRACK;
        const socket = new Vector3(side * 1.533, 1.277, socketOffset(back));
        pivot.add(spindle);
        mount.add(pivot);
        this.group.add(mount, strut);
        this.wheels.push({ mount, pivot, spindle, strut, socket, right, back, x: 0, z: 0, ground: 0 });
      }
    }
  }

  setHeadlights(strength: number): void {
    const boost = this.nightVisionOn ? 1.85 : 1;
    this.beam.visible = strength > 0;
    this.beam.intensity = 470 * strength * boost;
    this.beam.distance = this.nightVisionOn ? 58 : 36;
    this.lenses.color.setScalar(0.72 + strength * 0.58 * boost);
  }

  syncModules(modules: InstalledModules): void {
    this.nightVisionOn = modules.nightVision;
    for (const [key, group] of this.moduleMeshes) {
      group.visible = modules[key];
    }
  }

  setCharging(active: boolean, time: number): void {
    this.chargeRing.visible = active;
    this.chargeInner.visible = active;
    this.chargeMotes.visible = active;
    if (!active) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
    this.chargeRing.material.opacity = 0.26 + pulse * 0.26;
    this.chargeRing.scale.setScalar(0.95 + pulse * 0.09);
    this.chargeInner.material.opacity = 0.24 + (1 - pulse) * 0.28;
    this.chargeInner.rotation.z = time * 1.15;
    this.chargeInner.scale.setScalar(0.98 + Math.sin(time * 2.4) * 0.06);
    for (let i = 0; i < 12; i++) {
      const phase = ((time * 0.65) + i / 12) % 1;
      const angle = (i / 12) * Math.PI * 2 + time * 0.55;
      const radius = 2.2 - phase * 1.35;
      this.moteDummy.position.set(Math.cos(angle) * radius, 0.2 + phase * 1.95, Math.sin(angle) * radius);
      this.moteDummy.rotation.set(0, angle, 0);
      const s = Math.sin(phase * Math.PI) * 1.05;
      this.moteDummy.scale.set(s, s * 1.4, s);
      this.moteDummy.updateMatrix();
      this.chargeMotes.setMatrixAt(i, this.moteDummy.matrix);
    }
    this.chargeMotes.instanceMatrix.needsUpdate = true;
  }

  update(rover: RoverState, seed: number, dt: number, bump = 0): void {
    const { x, z, yaw, speed, steering, acceleration, yawRate } = rover;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const centerHeight = groundHeight(x, z, seed);
    let front = 0;
    let rear = 0;
    let left = 0;
    let right = 0;
    for (const wheel of this.wheels) {
      const wheelX = x + wheel.right * cos + wheel.back * sin;
      const wheelZ = z - wheel.right * sin + wheel.back * cos;
      const height = groundHeight(wheelX, wheelZ, seed);
      const angle = wheel.back < 0 ? steering : 0;
      const wheelYaw = yaw + angle;
      if (!this.firstFrame) {
        const travel = -(wheelX - wheel.x) * Math.sin(wheelYaw) - (wheelZ - wheel.z) * Math.cos(wheelYaw);
        const distance = Math.hypot(travel, height - wheel.ground) * Math.sign(travel);
        wheel.spindle.rotation.x = wrapAngle(wheel.spindle.rotation.x - distance / WHEEL_RADIUS);
      }
      wheel.x = wheelX;
      wheel.z = wheelZ;
      wheel.ground = height;
      wheel.mount.position.set(wheel.right, height + WHEEL_RADIUS - centerHeight, wheel.back);
      wheel.pivot.rotation.y = angle;
      if (wheel.back < 0) front += height;
      if (wheel.back > 0) rear += height;
      if (wheel.right < 0) left += height;
      else right += height;
    }

    const pitch = Math.atan2(front - rear, 4 * AXLE_SPACING);
    const roll = Math.atan2(right - left, 6 * HALF_TRACK);
    const blend = this.firstFrame ? 1 : 1 - Math.exp(-12 * dt);
    const loadPitch = Math.max(-0.14, Math.min(0.115, acceleration * 0.0115));
    const loadRoll = Math.max(-0.14, Math.min(0.14, -yawRate * speed * 0.018));
    const bodyHeight = Math.max((left + right) / 6 - centerHeight, -0.18);
    this.bumpOffset = Math.max(this.bumpOffset * Math.exp(-9 * dt), bump * 0.22);
    this.body.position.y += (bodyHeight + this.bumpOffset - this.body.position.y) * blend;
    this.body.rotation.x += (pitch + loadPitch + this.bumpOffset * 0.25 - this.body.rotation.x) * blend;
    this.body.rotation.z += (roll + loadRoll - this.body.rotation.z) * blend;
    this.body.updateMatrix();
    for (const wheel of this.wheels) {
      const { strut, mount, pivot, socket } = wheel;
      strut.position.set(Math.sign(wheel.right) * 0.382, 0, 0).applyQuaternion(pivot.quaternion).add(mount.position);
      const axis = this.strutDirection.copy(socket).applyMatrix4(this.body.matrix).sub(strut.position);
      strut.scale.y = axis.length();
      strut.quaternion.setFromUnitVectors(up, axis.normalize());
    }
    this.group.position.set(x, centerHeight, z);
    this.group.rotation.y = yaw;
    const braking = acceleration < -1.8 && speed > 0.3;
    const reversing = speed < -0.4;
    if (reversing) this.brakeLamps.color.setRGB(1.85, 1.75, 1.45);
    else if (braking) this.brakeLamps.color.setRGB(2.2, 0.25, 0.14);
    else this.brakeLamps.color.setHex(0x4a1210);
    this.firstFrame = false;
  }
}
