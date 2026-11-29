import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/* =========================================================================
   Personajes ORIGINALES del "Circo de Colores".
   Cada uno es un rig simple con nodos con nombre:
     Body, Head, ArmL, ArmR, LegL, LegR
   y clips de animación (Reposo, Saludar, Saltar, Bailar, Aplaudir, Girar, Asentir)
   que se exportan dentro del .glb para usarlos en Blender, Unity, web, etc.
   ========================================================================= */

export const CHARACTERS = [
  { id: 'lulu', name: 'Lulú', kind: 'la payasita', color: '#FFD60A', emoji: '🤡' },
  { id: 'tito', name: 'Tito', kind: 'el elefante', color: '#29B6F6', emoji: '🐘' },
  { id: 'leo', name: 'Leo', kind: 'el león', color: '#FF8C42', emoji: '🦁' },
  { id: 'bimba', name: 'Bimba', kind: 'la conejita', color: '#FF8FB1', emoji: '🐰' },
];

export const ACTIONS = [
  { name: 'Saludar', emoji: '👋', reps: 1 },
  { name: 'Saltar', emoji: '🦘', reps: 2 },
  { name: 'Bailar', emoji: '💃', reps: 3 },
  { name: 'Aplaudir', emoji: '👏', reps: 5 },
  { name: 'Girar', emoji: '🌀', reps: 1 },
  { name: 'Asentir', emoji: '🙂', reps: 1 },
  { name: 'Reposo', emoji: '😌', reps: Infinity },
];

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...extra });

function mesh(geo, mat, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.rotation.set(...r);
  m.scale.set(...s);
  if (name) m.name = name;
  m.castShadow = true;
  return m;
}
function group(name, p = [0, 0, 0]) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(...p);
  return g;
}

/* ---------- Rig base ---------- */
function buildBase(c) {
  const root = group(c.rootName);
  const body = group('Body');
  root.add(body);

  // Piernas
  const legs = [1, -1].map((sx) => {
    const leg = group(sx > 0 ? 'LegL' : 'LegR', [0.2 * sx, 0.5, 0]);
    leg.add(mesh(new THREE.CapsuleGeometry(0.12, 0.25, 6, 12), M(c.legs), { p: [0, -0.22, 0] }));
    leg.add(mesh(new THREE.SphereGeometry(0.16, 16, 12), M(c.feet), { p: [0, -0.46, 0.06], s: [1, 0.6, 1.35] }));
    body.add(leg);
    return leg;
  });

  // Torso
  const torso = mesh(new THREE.SphereGeometry(0.5, 32, 24), M(c.body), { p: [0, 0.95, 0], s: [1, 1.08, 0.9], name: 'Torso' });
  body.add(torso);

  // Cabeza
  const head = group('Head', [0, 1.62, 0]);
  body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.48, 32, 24), M(c.skin), { s: [1, 0.95, 0.95], name: 'Skull' }));
  const white = M('#ffffff');
  const black = M('#1d1238', { roughness: 0.3 });
  for (const sx of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.1, 16, 12), white, { p: [sx * 0.16, 0.05, 0.4], s: [1, 1.2, 0.6] }));
    head.add(mesh(new THREE.SphereGeometry(0.065, 16, 12), black, { p: [sx * 0.16, 0.04, 0.46] }));
    head.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), white, { p: [sx * 0.16 + 0.025, 0.08, 0.515] }));
    head.add(mesh(new THREE.SphereGeometry(0.07, 12, 8), M(c.cheeks ?? '#FF8FB1'), { p: [sx * 0.28, -0.1, 0.37], s: [1, 0.7, 0.4] }));
  }
  head.add(
    mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 20, Math.PI), M('#8a1c2b'), {
      p: [0, c.mouthY ?? -0.14, c.mouthZ ?? 0.43],
      r: [0, 0, Math.PI],
    })
  );

  // Brazos (pivote en el hombro)
  const arms = [1, -1].map((sx) => {
    const arm = group(sx > 0 ? 'ArmL' : 'ArmR', [0.45 * sx, 1.22, 0]);
    arm.rotation.z = 0.2 * sx;
    arm.add(mesh(new THREE.CapsuleGeometry(0.1, 0.3, 6, 12), M(c.arms), { p: [0, -0.22, 0] }));
    arm.add(mesh(new THREE.SphereGeometry(0.12, 16, 12), M(c.hands), { p: [0, -0.46, 0] }));
    body.add(arm);
    return arm;
  });

  return { root, body, torso, head, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1] };
}

function partyHat(color, pom = '#FFD60A') {
  const g = new THREE.Group();
  g.add(mesh(new THREE.ConeGeometry(0.2, 0.42, 24), M(color)));
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24), M(pom), { p: [0, -0.2, 0], r: [Math.PI / 2, 0, 0] }));
  g.add(mesh(new THREE.SphereGeometry(0.07, 12, 8), M(pom), { p: [0, 0.23, 0] }));
  return g;
}

/* ---------- Personajes ---------- */
const BUILDERS = {
  lulu() {
    const r = buildBase({
      rootName: 'Lulu', skin: '#FFE3CF', body: '#FFD60A', arms: '#FFD60A', hands: '#FFFFFF',
      legs: '#8E6CEF', feet: '#E63946',
    });
    // Lunares del vestido
    const dotCols = ['#E63946', '#29B6F6', '#7CC243', '#8E6CEF'];
    const dots = [[0.3, 0.15], [-0.25, 0.3], [0.05, -0.2], [-0.35, -0.15], [0.4, -0.3], [0.15, 0.4]];
    dots.forEach(([x, y], i) => {
      const z = Math.sqrt(Math.max(0, 0.25 - x * x - y * y));
      r.torso.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), M(dotCols[i % 4]), { p: [x, y, z], s: [1, 1, 0.4] }));
    });
    // Gola
    r.body.add(mesh(new THREE.TorusGeometry(0.28, 0.08, 10, 24), M('#FF8FB1'), { p: [0, 1.36, 0], r: [Math.PI / 2, 0, 0] }));
    // Nariz redonda, coletas y gorrito
    r.head.add(mesh(new THREE.SphereGeometry(0.08, 16, 12), M('#E63946', { roughness: 0.25 }), { p: [0, -0.02, 0.48] }));
    for (const sx of [-1, 1]) {
      r.head.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), M('#FF8C42'), { p: [sx * 0.46, 0.1, -0.05] }));
      r.head.add(mesh(new THREE.SphereGeometry(0.14, 16, 12), M('#FF8C42'), { p: [sx * 0.58, -0.1, -0.05] }));
    }
    r.head.add(mesh(new THREE.SphereGeometry(0.3, 16, 12), M('#FF8C42'), { p: [0, 0.22, -0.12], s: [1.4, 0.8, 1.1] }));
    const hat = partyHat('#7CC243');
    hat.position.set(0.08, 0.6, 0);
    hat.rotation.z = -0.2;
    r.head.add(hat);
    return r.root;
  },

  tito() {
    const r = buildBase({
      rootName: 'Tito', skin: '#8FD3FF', body: '#E63946', arms: '#8FD3FF', hands: '#8FD3FF',
      legs: '#8FD3FF', feet: '#FFD60A', mouthY: -0.2, mouthZ: 0.4,
    });
    for (const sx of [-1, 1]) {
      const ear = group(sx > 0 ? 'EarL' : 'EarR', [sx * 0.46, 0.05, -0.05]);
      ear.rotation.y = sx * 0.5;
      ear.add(mesh(new THREE.SphereGeometry(0.34, 20, 14), M('#8FD3FF'), { s: [1, 1.1, 0.22] }));
      ear.add(mesh(new THREE.SphereGeometry(0.24, 16, 12), M('#FF8FB1'), { p: [0, 0, 0.05], s: [1, 1.1, 0.15] }));
      r.head.add(ear);
      // botones del overol
      r.torso.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#FFD60A'), { p: [sx * 0.17, 0.25, 0.42] }));
    }
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0.38),
      new THREE.Vector3(0, -0.12, 0.58),
      new THREE.Vector3(0, -0.08, 0.74),
      new THREE.Vector3(0, 0.08, 0.82),
    ]);
    r.head.add(mesh(new THREE.TubeGeometry(curve, 20, 0.085, 12, false), M('#8FD3FF'), { name: 'Trunk' }));
    r.head.add(mesh(new THREE.TorusGeometry(0.085, 0.02, 8, 16), M('#6bbbe6'), { p: [0, 0.08, 0.82], r: [Math.PI / 2.5, 0, 0] }));
    const hat = partyHat('#29B6F6', '#E63946');
    hat.position.set(-0.05, 0.6, 0);
    hat.rotation.z = 0.15;
    r.head.add(hat);
    return r.root;
  },

  leo() {
    const r = buildBase({
      rootName: 'Leo', skin: '#FFC93C', body: '#FFC93C', arms: '#FFC93C', hands: '#FFE08A',
      legs: '#FFC93C', feet: '#FFE08A', mouthY: -0.2, mouthZ: 0.5,
    });
    // Melena
    const maneMat = M('#FF8C42');
    r.head.add(mesh(new THREE.SphereGeometry(0.5, 20, 14), maneMat, { p: [0, 0, -0.16], s: [1.05, 1.05, 0.6] }));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      r.head.add(mesh(new THREE.SphereGeometry(0.17, 12, 10), maneMat, { p: [Math.cos(a) * 0.5, Math.sin(a) * 0.48, -0.08] }));
    }
    for (const sx of [-1, 1]) {
      r.head.add(mesh(new THREE.SphereGeometry(0.12, 12, 10), M('#FFC93C'), { p: [sx * 0.3, 0.38, 0.05] }));
      r.head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), M('#FF8FB1'), { p: [sx * 0.3, 0.38, 0.13] }));
    }
    r.head.add(mesh(new THREE.SphereGeometry(0.16, 16, 12), M('#FFF3D6'), { p: [0, -0.12, 0.4], s: [1.3, 0.8, 0.7] }));
    r.head.add(mesh(new THREE.SphereGeometry(0.06, 12, 8), M('#6B3A2A'), { p: [0, -0.04, 0.5], s: [1.3, 0.8, 0.8] }));
    // Corbatín
    const bowMat = M('#E63946');
    for (const sx of [-1, 1]) {
      r.body.add(mesh(new THREE.ConeGeometry(0.1, 0.18, 12), bowMat, { p: [sx * 0.1, 1.36, 0.36], r: [0, 0, (sx * Math.PI) / 2] }));
    }
    r.body.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), bowMat, { p: [0, 1.36, 0.38] }));
    // Cola
    const tail = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.75, -0.4),
      new THREE.Vector3(0, 0.6, -0.7),
      new THREE.Vector3(0, 0.85, -0.9),
    ]);
    r.body.add(mesh(new THREE.TubeGeometry(tail, 16, 0.04, 8, false), M('#FFC93C')));
    r.body.add(mesh(new THREE.SphereGeometry(0.1, 12, 10), maneMat, { p: [0, 0.88, -0.92] }));
    return r.root;
  },

  bimba() {
    const r = buildBase({
      rootName: 'Bimba', skin: '#FFFFFF', body: '#FF8FB1', arms: '#FFFFFF', hands: '#FFFFFF',
      legs: '#FFFFFF', feet: '#FF8FB1', cheeks: '#FF6FA0',
    });
    for (const sx of [-1, 1]) {
      const ear = group(sx > 0 ? 'EarL' : 'EarR', [sx * 0.16, 0.4, 0]);
      ear.rotation.z = -sx * 0.18;
      ear.add(mesh(new THREE.CapsuleGeometry(0.1, 0.42, 6, 12), M('#FFFFFF'), { p: [0, 0.3, 0] }));
      ear.add(mesh(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12), M('#FF8FB1'), { p: [0, 0.3, 0.06], s: [1, 1, 0.5] }));
      r.head.add(ear);
    }
    r.head.add(mesh(new THREE.SphereGeometry(0.05, 12, 8), M('#FF6FA0'), { p: [0, -0.03, 0.47] }));
    // Moño
    const bow = M('#8E6CEF');
    for (const sx of [-1, 1]) {
      r.body.add(mesh(new THREE.ConeGeometry(0.1, 0.18, 12), bow, { p: [sx * 0.1, 1.36, 0.36], r: [0, 0, (sx * Math.PI) / 2] }));
    }
    r.body.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), bow, { p: [0, 1.36, 0.38] }));
    // Colita de algodón
    r.body.add(mesh(new THREE.SphereGeometry(0.15, 14, 10), M('#FFFFFF'), { p: [0, 0.75, -0.45] }));
    // Falda con vuelo
    r.body.add(mesh(new THREE.ConeGeometry(0.62, 0.35, 32, 1, true), M('#FFD60A', { side: THREE.DoubleSide }), { p: [0, 0.68, 0] }));
    return r.root;
  },
};

/* ---------- Animaciones ---------- */
const REST = {
  'Body.position': [0, 0, 0],
  'Body.quaternion': [0, 0, 0],
  'Head.quaternion': [0, 0, 0],
  'ArmL.quaternion': [0, 0, 0.2],
  'ArmR.quaternion': [0, 0, -0.2],
  'LegL.quaternion': [0, 0, 0],
  'LegR.quaternion': [0, 0, 0],
};
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function makeClip(name, duration, spec) {
  const tracks = Object.keys(REST).map((key) => {
    const keys = spec[key] || [[0, REST[key]], [duration, REST[key]]];
    const times = keys.map((k) => k[0]);
    if (key.endsWith('.position')) {
      return new THREE.VectorKeyframeTrack(key, times, keys.flatMap((k) => k[1]));
    }
    const values = keys.flatMap((k) => _q.setFromEuler(_e.set(...k[1])).toArray());
    return new THREE.QuaternionKeyframeTrack(key, times, values);
  });
  return new THREE.AnimationClip(name, duration, tracks);
}

// helper para brazos espejados: zL para el izquierdo; el derecho usa -zL
const arm = (x, zL) => ({ L: [x, 0, zL], R: [x, 0, -zL] });
function armsTrack(keys) {
  return {
    'ArmL.quaternion': keys.map(([t, x, z]) => [t, arm(x, z).L]),
    'ArmR.quaternion': keys.map(([t, x, z]) => [t, arm(x, z).R]),
  };
}

function buildClips() {
  const P = Math.PI;
  return [
    makeClip('Reposo', 2, {
      'Body.position': [[0, [0, 0, 0]], [1, [0, 0.04, 0]], [2, [0, 0, 0]]],
      'Head.quaternion': [[0, [0, 0, 0.05]], [1, [0, 0, -0.05]], [2, [0, 0, 0.05]]],
      ...armsTrack([[0, 0, 0.2], [1, 0, 0.28], [2, 0, 0.2]]),
    }),
    makeClip('Saludar', 2.2, {
      'ArmR.quaternion': [
        [0, [0, 0, -0.2]], [0.3, [0, 0, -2.6]], [0.5, [0, 0, -2.15]], [0.7, [0, 0, -2.75]],
        [0.9, [0, 0, -2.15]], [1.1, [0, 0, -2.75]], [1.3, [0, 0, -2.15]], [1.5, [0, 0, -2.75]],
        [1.7, [0, 0, -2.3]], [2.2, [0, 0, -0.2]],
      ],
      'Head.quaternion': [[0, [0, 0, 0]], [0.3, [0.05, 0, 0.15]], [1.8, [0.05, 0, 0.15]], [2.2, [0, 0, 0]]],
      'Body.quaternion': [[0, [0, 0, 0]], [0.3, [0, 0, 0.06]], [1.8, [0, 0, 0.06]], [2.2, [0, 0, 0]]],
    }),
    makeClip('Saltar', 0.9, {
      'Body.position': [[0, [0, 0, 0]], [0.15, [0, -0.08, 0]], [0.45, [0, 0.75, 0]], [0.75, [0, 0, 0]], [0.9, [0, 0, 0]]],
      ...armsTrack([[0, 0, 0.2], [0.15, 0, 0.5], [0.45, 0, 2.6], [0.75, 0, 0.5], [0.9, 0, 0.2]]),
      'LegL.quaternion': [[0, [0, 0, 0]], [0.45, [-0.3, 0, 0.15]], [0.75, [0, 0, 0]], [0.9, [0, 0, 0]]],
      'LegR.quaternion': [[0, [0, 0, 0]], [0.45, [-0.3, 0, -0.15]], [0.75, [0, 0, 0]], [0.9, [0, 0, 0]]],
    }),
    makeClip('Bailar', 1.6, {
      'Body.quaternion': [[0, [0, 0, 0]], [0.4, [0, 0.2, 0.18]], [0.8, [0, 0, 0]], [1.2, [0, -0.2, -0.18]], [1.6, [0, 0, 0]]],
      'Body.position': [[0, [0, 0, 0]], [0.2, [0, 0.1, 0]], [0.4, [0, 0, 0]], [0.6, [0, 0.1, 0]], [0.8, [0, 0, 0]], [1.0, [0, 0.1, 0]], [1.2, [0, 0, 0]], [1.4, [0, 0.1, 0]], [1.6, [0, 0, 0]]],
      'Head.quaternion': [[0, [0, 0, 0]], [0.4, [0, 0, -0.2]], [0.8, [0, 0, 0]], [1.2, [0, 0, 0.2]], [1.6, [0, 0, 0]]],
      'ArmL.quaternion': [[0, [0, 0, 1.2]], [0.4, [0, 0, 2.6]], [0.8, [0, 0, 1.2]], [1.2, [0, 0, 0.3]], [1.6, [0, 0, 1.2]]],
      'ArmR.quaternion': [[0, [0, 0, -1.2]], [0.4, [0, 0, -0.3]], [0.8, [0, 0, -1.2]], [1.2, [0, 0, -2.6]], [1.6, [0, 0, -1.2]]],
      'LegL.quaternion': [[0, [0, 0, 0]], [0.4, [-0.4, 0, 0]], [0.8, [0, 0, 0]], [1.6, [0, 0, 0]]],
      'LegR.quaternion': [[0, [0, 0, 0]], [0.8, [0, 0, 0]], [1.2, [-0.4, 0, 0]], [1.6, [0, 0, 0]]],
    }),
    makeClip('Aplaudir', 0.5, {
      ...armsTrack([[0, -1.3, 0.35], [0.22, -1.3, -0.75], [0.5, -1.3, 0.35]]),
      'Body.position': [[0, [0, 0, 0]], [0.22, [0, 0.05, 0]], [0.5, [0, 0, 0]]],
      'Head.quaternion': [[0, [0, 0, 0]], [0.22, [0.15, 0, 0]], [0.5, [0, 0, 0]]],
    }),
    makeClip('Girar', 1.4, {
      'Body.quaternion': [[0, [0, 0, 0]], [0.35, [0, P / 2, 0]], [0.7, [0, P, 0]], [1.05, [0, (3 * P) / 2, 0]], [1.4, [0, 2 * P, 0]]],
      'Body.position': [[0, [0, 0, 0]], [0.7, [0, 0.25, 0]], [1.4, [0, 0, 0]]],
      ...armsTrack([[0, 0, 0.2], [0.25, 0, 1.4], [1.15, 0, 1.4], [1.4, 0, 0.2]]),
    }),
    makeClip('Asentir', 1.0, {
      'Head.quaternion': [[0, [0, 0, 0]], [0.2, [0.35, 0, 0]], [0.4, [-0.05, 0, 0]], [0.6, [0.35, 0, 0]], [1.0, [0, 0, 0]]],
      ...armsTrack([[0, 0, 0.2], [0.3, -0.3, 0.35], [0.8, -0.3, 0.35], [1.0, 0, 0.2]]),
    }),
  ];
}

export function createCharacter(id) {
  const root = BUILDERS[id]();
  root.userData.charId = id;
  return { root, clips: buildClips() };
}

/** Exporta un personaje como .glb binario con todas sus animaciones. */
export async function exportCharacterGLB(id) {
  const { root, clips } = createCharacter(id);
  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(root, { binary: true, animations: clips });
  return new Blob([glb], { type: 'model/gltf-binary' });
}

/* =========================================================================
   Escenario 3D interactivo
   ========================================================================= */
export function createStage(container, { onSelect } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.1, 100);

  scene.add(new THREE.HemisphereLight('#ffffff', '#ffd6e5', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(3, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  scene.add(key);

  // Escenario circular de circo
  const stage = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.3, 64), M('#E63946'));
  disc.position.y = -0.15;
  disc.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CircleGeometry(4.1, 64), M('#FFF3D6'));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.005;
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.1, 10, 64), M('#FFD60A'));
  ring.rotation.x = Math.PI / 2;
  stage.add(disc, top, ring);
  const starCols = ['#29B6F6', '#7CC243', '#8E6CEF', '#FF8FB1', '#FF8C42'];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M(starCols[i % 5], { emissive: starCols[i % 5], emissiveIntensity: 0.5 }));
    s.position.set(Math.cos(a) * 4.55, -0.12, Math.sin(a) * 4.55);
    stage.add(s);
  }
  scene.add(stage);

  const chars = CHARACTERS.map((meta, i) => {
    const { root, clips } = createCharacter(meta.id);
    const x = (i - (CHARACTERS.length - 1) / 2) * 1.75;
    root.position.set(x, 0, i % 2 ? -0.4 : 0.2);
    root.rotation.y = -x * 0.1;
    scene.add(root);
    const mixer = new THREE.AnimationMixer(root);
    const actions = Object.fromEntries(clips.map((c) => [c.name, mixer.clipAction(c)]));
    actions.Reposo.time = Math.random() * 2;
    actions.Reposo.play();
    const ch = { meta, root, mixer, actions, current: 'Reposo' };
    mixer.addEventListener('finished', (e) => {
      if (e.action === actions[ch.current] && ch.current !== 'Reposo') {
        const idle = actions.Reposo;
        idle.reset().play();
        e.action.crossFadeTo(idle, 0.35, false);
        ch.current = 'Reposo';
      }
    });
    return ch;
  });

  const target = new THREE.Vector3(0, 1.05, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 4;
  controls.maxDistance = 14;
  controls.minPolarAngle = 0.6;
  controls.maxPolarAngle = 1.55;

  const fit = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dist = camera.aspect < 0.9 ? 12.5 : camera.aspect < 1.4 ? 9.5 : 8;
    camera.position.set(0, 2.6, dist);
    controls.update();
  };
  fit();

  function play(id, name) {
    const action = ACTIONS.find((a) => a.name === name);
    const list = id === 'all' ? chars : chars.filter((c) => c.meta.id === id);
    list.forEach((ch, i) => {
      const next = ch.actions[name];
      const start = () => {
        next.reset();
        next.setLoop(THREE.LoopRepeat, action.reps);
        next.clampWhenFinished = action.reps !== Infinity;
        next.play();
        if (ch.current !== name) ch.actions[ch.current].crossFadeTo(next, 0.3, false);
        ch.current = name;
      };
      // un pequeño desfase cuando lo hacen todos, se ve más natural
      if (id === 'all' && name !== 'Reposo') setTimeout(start, i * 90);
      else start();
    });
  }

  // Seleccionar personaje con clic / toque
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downAt = null;
  const onDown = (e) => (downAt = { x: e.clientX, y: e.clientY });
  const onUp = (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(chars.map((c) => c.root), true)[0];
    if (!hit) return;
    let o = hit.object;
    while (o && !o.userData.charId) o = o.parent;
    if (o) {
      onSelect?.(o.userData.charId);
      play(o.userData.charId, 'Saludar');
    }
  };
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);

  // Solo renderiza cuando el escenario está visible
  let visible = true;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
  io.observe(container);
  const ro = new ResizeObserver(fit);
  ro.observe(container);

  const clock = new THREE.Clock();
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    chars.forEach((c) => c.mixer.update(dt));
    controls.update();
    renderer.render(scene, camera);
  };
  loop();

  return {
    play,
    /** Foto PNG con fondo transparente de los personajes en su pose actual. */
    snapshot() {
      stage.visible = false;
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      stage.visible = true;
      return url;
    },
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
