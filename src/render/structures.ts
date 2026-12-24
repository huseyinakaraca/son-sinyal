import { Group, Mesh, MeshBasicMaterial } from 'three';
import type { Structure } from '../world/structures';
import { Parts, paint as p } from './parts';

function buildServiceStation(): Group {
  const hull = new Parts();
  const lights = new Parts();
  const w = 3.8;
  const d = 2.85;

  // Deep concrete/steel bay foundation so slopes never leave floating corners.
  hull.armor(0, [p.graphite, p.steel, p.joint], [
    [-1.8, w + 0.15, -d - 0.15, d + 0.15, 0.5],
    [0.25, w, -d, d, 0.45],
    [0.42, w - 0.12, -d + 0.12, d - 0.12, 0.4],
  ]);

  // Front drive-in guide rails and illuminated chevrons.
  for (const s of [-1, 1]) {
    hull.box(p.orange, [s * 2.7, 0.62, 1.45], [0.22, 0.44, 1.7]);
    hull.box(p.graphite, [s * 2.7, 0.9, 1.45], [0.26, 0.12, 1.78]);
    lights.box(p.cyan, [s * 2.57, 0.68, 1.45], [0.04, 0.08, 1.35]);
    lights.box(p.brass, [s * 2.7, 0.98, 2.22], [0.16, 0.08, 0.08]);
  }

  // Rear armored service bay shelter.
  hull.armor(0, [p.joint, p.shell, p.edge], [
    [0.42, 3.4, -2.6, -0.5, 0.35],
    [2.35, 3.35, -2.55, -0.55, 0.35],
    [2.65, 3.1, -2.35, -0.7, 0.35],
  ]);
  hull.box(p.orange, [0, 2.22, -0.52], [5.8, 0.24, 0.1]);
  hull.box(p.black, [0, 1.3, -0.52], [2.4, 1.65, 0.12]);
  for (let i = -2; i <= 2; i++) {
    hull.box(p.alloy, [i * 0.46, 1.3, -0.45], [0.12, 1.48, 0.08]);
  }

  // Overhead gantry frame with articulated repair arms.
  for (const s of [-1, 1]) {
    hull.tube(p.steel, [s * 3.15, 0.4, 2.1], [s * 3.15, 3.7, 2.1], 0.22, 0.18, 6);
    hull.tube(p.orange, [s * 3.15, 2.1, 2.1], [s * 3.15, 2.6, 2.1], 0.25, 0.25, 6);
    hull.tube(p.steel, [s * 3.15, 3.65, 2.1], [s * 3.15, 3.65, -0.7], 0.18, 0.18, 6);
    // Articulated tool arm leaning toward the bay.
    hull.tube(p.graphite, [s * 2.2, 3.48, 1.35], [s * 1.45, 2.75, 1.35], 0.1, 0.08, 6);
    hull.box(p.orange, [s * 1.35, 2.62, 1.35], [0.24, 0.28, 0.24]);
    lights.box(p.cyan, [s * 1.35, 2.46, 1.35], [0.14, 0.06, 0.14]);
  }
  hull.box(p.steel, [0, 3.72, 2.1], [6.6, 0.34, 0.48]);
  hull.box(p.orange, [0, 3.72, 2.36], [4.2, 0.12, 0.05]);
  lights.box(p.cyan, [0, 3.52, 2.15], [3.6, 0.07, 0.09]);

  // Angled roof solar canopy panels.
  for (let i = -1; i <= 1; i++) {
    hull.box(p.graphite, [i * 2.05, 3.25, -1.55], [1.75, 0.09, 2.1], [0.24, 0, 0]);
    hull.box(0x23436d, [i * 2.05, 3.31, -1.55], [1.58, 0.04, 1.92], [0.24, 0, 0]);
    hull.box(p.alloy, [i * 2.05, 3.34, -1.55], [0.04, 0.03, 1.88], [0.24, 0, 0]);
  }

  // Diagnostic console kiosk at bay side.
  hull.box(p.graphite, [-2.55, 1.05, 0.25], [0.65, 1.25, 0.55]);
  hull.box(p.shell, [-2.55, 1.72, 0.22], [0.7, 0.42, 0.42], [-0.32, 0, 0]);
  lights.box(p.cyan, [-2.55, 1.74, 0.45], [0.5, 0.24, 0.03], [-0.32, 0, 0]);

  const group = new Group();
  group.add(hull.mesh(), lights.mesh(false));
  return group;
}

function buildResearchBase(): Group {
  const hull = new Parts();
  const lights = new Parts();

  // Wide stepped plinth.
  hull.armor(0, [p.graphite, p.steel, p.joint], [
    [-1.8, 4.7, -3.7, 3.7, 0.65],
    [0.35, 4.55, -3.55, 3.55, 0.6],
    [0.58, 4.3, -3.3, 3.3, 0.55],
  ]);

  // Main beveled laboratory module.
  hull.armor(-0.6, [p.joint, p.shell, p.white, p.edge], [
    [0.58, 3.4, -2.6, 1.6, 0.55],
    [1.8, 3.5, -2.7, 1.7, 0.6],
    [3.15, 3.2, -2.4, 1.4, 0.55],
    [3.62, 2.5, -1.9, 1.0, 0.45],
  ]);
  // Structural ribs and armored windows.
  for (const x of [-2.4, -0.6, 1.2]) {
    hull.box(p.orange, [x, 2.05, 1.68], [0.22, 2.6, 0.14]);
    hull.box(p.graphite, [x, 3.68, -0.45], [0.24, 0.22, 3.0]);
  }
  for (const x of [-1.5, 0.3]) {
    hull.box(p.black, [x, 2.15, 1.68], [1.15, 0.65, 0.12]);
    lights.box(p.cyan, [x, 2.15, 1.75], [0.95, 0.16, 0.04]);
  }

  // Side cylindrical airlock annex.
  hull.tube(p.steel, [2.75, 1.75, -0.5], [4.25, 1.75, -0.5], 1.15, 1.05, 10);
  hull.tube(p.orange, [3.95, 1.75, -0.5], [4.18, 1.75, -0.5], 1.12, 1.12, 10);
  hull.tube(p.joint, [4.22, 1.75, -0.5], [4.38, 1.75, -0.5], 0.92, 0.85, 10);
  lights.tube(p.brass, [4.36, 2.45, -0.5], [4.46, 2.45, -0.5], 0.1, 0.1, 6);

  // Roof communications mast and twin telemetry antennas.
  hull.tube(p.graphite, [-2.2, 3.55, -0.9], [-2.2, 8.1, -0.9], 0.22, 0.09, 8);
  hull.tube(p.orange, [-2.2, 6.2, -0.9], [-2.2, 6.7, -0.9], 0.26, 0.26, 8);
  lights.tube(p.red, [-2.2, 8.1, -0.9], [-2.2, 8.35, -0.9], 0.13, 0.13, 6);
  hull.tube(p.steel, [-0.5, 3.58, -1.2], [-0.5, 5.2, -1.2], 0.18, 0.12, 8);
  hull.tube(p.shell, [-0.5, 5.15, -1.1], [-0.85, 5.75, -0.35], 0.22, 1.15, 12);
  hull.tube(p.edge, [-0.85, 5.75, -0.35], [-0.95, 5.9, -0.15], 1.05, 0.9, 12);
  lights.tube(p.cyan, [-1.1, 6.2, 0.35], [-1.16, 6.3, 0.48], 0.12, 0.12, 6);
  hull.tube(p.graphite, [0.95, 3.55, -1.0], [1.1, 6.8, -1.0], 0.1, 0.05, 6);
  lights.tube(p.cyan, [1.1, 6.8, -1.0], [1.12, 6.98, -1.0], 0.09, 0.09, 6);

  // Exterior data terminal kiosk.
  hull.box(p.graphite, [-0.8, 1.05, 2.7], [0.9, 1.0, 0.65]);
  hull.box(p.orange, [-0.8, 1.58, 2.7], [0.96, 0.12, 0.72]);
  hull.box(p.shell, [-0.8, 1.95, 2.6], [0.85, 0.65, 0.42], [-0.24, 0, 0]);
  lights.box(p.cyan, [-0.8, 1.97, 2.84], [0.64, 0.38, 0.04], [-0.24, 0, 0]);

  const group = new Group();
  group.add(hull.mesh(), lights.mesh(false));
  return group;
}

function buildShipWreck(): Group {
  const hull = new Parts();
  const lights = new Parts();

  // Sand-embedded structural base and scattered scorched plating.
  hull.armor(0, [p.graphite, p.oxide, p.joint], [
    [-1.8, 5.1, -2.9, 2.9, 0.8],
    [0.05, 4.9, -2.7, 2.7, 0.75],
  ]);

  // Tilted broken fuselage embedded nose-down into the sand.
  hull.box(p.shell, [-0.5, 1.65, 0.1], [6.4, 2.1, 2.65], [0.16, 0.06, -0.22]);
  hull.box(p.white, [-0.4, 2.7, 0.05], [5.4, 0.55, 1.9], [0.16, 0.06, -0.22]);
  hull.box(p.orange, [-2.1, 2.15, 0.3], [1.45, 2.05, 2.72], [0.16, 0.06, -0.22]);
  hull.box(p.black, [2.75, 1.25, -0.2], [1.1, 1.7, 2.2], [0.16, 0.06, -0.22]);
  // Exposed hull ribs at the sheared break.
  for (let i = -2; i <= 2; i++) {
    hull.box(p.steel, [2.45, 1.15 + i * 0.28, -0.2 + i * 0.42], [1.4, 0.12, 0.18], [0.1, 0.2, -0.3]);
  }
  // Cockpit viewport remnants.
  hull.box(p.black, [-3.45, 2.2, 0.2], [1.2, 0.9, 1.8], [0.16, 0.06, -0.38]);
  lights.box(p.cyan, [-3.75, 2.35, 0.2], [0.22, 0.32, 1.2], [0.16, 0.06, -0.38]);

  // Sheared port wing and detached scrap wingtip.
  hull.box(p.edge, [-0.2, 1.85, -2.1], [3.2, 0.32, 2.1], [0.35, -0.28, -0.15]);
  hull.box(p.orange, [-0.4, 2.0, -2.9], [2.4, 0.18, 0.45], [0.35, -0.28, -0.15]);
  hull.box(p.graphite, [3.1, 0.65, -2.1], [2.1, 0.26, 1.4], [-0.28, 0.45, 0.22]);

  // Torn starboard thruster nacelle.
  hull.tube(p.graphite, [1.8, 1.45, 2.0], [4.1, 1.95, 2.2], 0.95, 0.78, 10);
  hull.tube(p.steel, [3.95, 1.92, 2.18], [4.55, 2.04, 2.24], 0.82, 0.96, 10);
  hull.tube(p.black, [4.45, 2.02, 2.22], [4.62, 2.06, 2.25], 0.66, 0.66, 10);
  lights.tube(p.brass, [4.58, 2.05, 2.24], [4.66, 2.07, 2.25], 0.42, 0.42, 10);

  // Salvageable data module beacon pod beside the break.
  hull.box(p.graphite, [1.2, 0.9, 1.15], [1.1, 0.95, 0.95]);
  hull.box(p.orange, [1.2, 1.42, 1.15], [1.18, 0.14, 1.0]);
  hull.tube(p.steel, [1.2, 1.48, 1.15], [1.2, 3.6, 1.15], 0.08, 0.05, 6);
  lights.tube(p.cyan, [1.2, 3.6, 1.15], [1.2, 3.92, 1.15], 0.16, 0.16, 8);
  lights.box(p.brass, [1.2, 1.05, 1.65], [0.68, 0.2, 0.06]);

  const group = new Group();
  group.add(hull.mesh(), lights.mesh(false));
  return group;
}

function buildMiningFacility(): Group {
  const hull = new Parts();
  const lights = new Parts();

  // Heavy industrial stepped foundation.
  hull.armor(0, [p.graphite, p.steel, p.joint], [
    [-1.8, 4.5, -3.9, 3.9, 0.6],
    [0.35, 4.35, -3.75, 3.75, 0.55],
    [0.65, 4.1, -3.5, 3.5, 0.5],
  ]);

  // Tall extractor truss tower with orange hazard bands.
  hull.tube(p.steel, [-1.4, 0.6, -1.2], [-1.4, 10.6, -1.2], 0.72, 0.5, 8);
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      hull.tube(p.graphite, [-1.4 + s * 1.4, 0.6, -1.2 + end * 1.4], [-1.4 + s * 0.75, 9.8, -1.2 + end * 0.75], 0.2, 0.14, 6);
      hull.tube(p.orange, [-1.4 + s * 1.12, 4.2, -1.2 + end * 1.12], [-1.4 + s * 1.0, 5.1, -1.2 + end * 1.0], 0.23, 0.23, 6);
    }
  }
  hull.box(p.shell, [-1.4, 10.1, -1.2], [2.4, 1.1, 2.4]);
  hull.box(p.orange, [-1.4, 10.72, -1.2], [2.5, 0.2, 2.5]);
  lights.box(p.brass, [-1.4, 10.1, 0.04], [1.7, 0.2, 0.08]);
  lights.tube(p.red, [-1.4, 10.82, -1.2], [-1.4, 11.35, -1.2], 0.18, 0.14, 6);

  // Angled ore conveyor chute from tower to storage silos.
  hull.box(p.steel, [0.45, 3.7, -0.45], [4.2, 0.48, 1.05], [0, -0.4, -0.42]);
  hull.box(p.orange, [0.45, 3.98, -0.45], [4.2, 0.14, 1.12], [0, -0.4, -0.42]);

  // Twin cylindrical storage silos.
  for (const z of [-1.75, 0.85]) {
    hull.tube(p.shell, [2.35, 0.6, z], [2.35, 4.8, z], 1.12, 1.12, 12);
    hull.tube(p.graphite, [2.35, 4.8, z], [2.35, 5.35, z], 1.16, 0.85, 12);
    hull.tube(p.orange, [2.35, 3.1, z], [2.35, 3.5, z], 1.16, 1.16, 12);
  }

  // Front turquoise energy-crystal containment vats.
  for (const x of [-2.4, -0.85, 0.7]) {
    hull.box(p.graphite, [x, 1.05, 2.25], [1.05, 0.85, 1.05]);
    hull.tube(0x146867, [x, 1.48, 2.25], [x, 2.35, 2.25], 0.36, 0.32, 6);
    lights.tube(0x83fff2, [x, 2.32, 2.25], [x + 0.08, 2.95, 2.25], 0.32, 0.05, 5);
  }

  const group = new Group();
  group.add(hull.mesh(), lights.mesh(false));
  return group;
}

export function createStructureModel(structure: Structure): Group {
  let group: Group;
  if (structure.kind === 'station') group = buildServiceStation();
  else if (structure.kind === 'research') group = buildResearchBase();
  else if (structure.kind === 'wreck') group = buildShipWreck();
  else group = buildMiningFacility();
  group.name = `structure-${structure.id}`;
  group.position.set(structure.x, structure.y, structure.z);
  group.rotation.y = structure.yaw;
  const beaconMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  group.traverse(part => {
    if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) {
      part.material = beaconMat;
    }
  });
  return group;
}

export function setStructureNight(structures: readonly Group[], nightFactor: number): void {
  const boost = 1 + nightFactor * 0.65;
  for (const structure of structures) {
    structure.traverse(part => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) {
        part.material.color.setScalar(boost);
      }
    });
  }
}
