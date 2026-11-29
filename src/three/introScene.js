import * as THREE from 'three';

export const COL = {
  red: '#E63946',
  white: '#FFFFFF',
  blue: '#29B6F6',
  lightBlue: '#7FD8FF',
  yellow: '#FFD60A',
  green: '#7CC243',
  purple: '#8E6CEF',
  pink: '#FF8FB1',
  orange: '#FF8C42',
};
const PARTY = [COL.red, COL.yellow, COL.blue, COL.green, COL.purple, COL.pink, COL.orange];

const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, ...extra });

function canvasTex(w, h, draw, repeat) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const stripeTex = (n) =>
  canvasTex(1024, 8, (g, w, h) => {
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? COL.white : COL.red;
      g.fillRect(Math.floor(i * sw), 0, Math.ceil(sw) + 1, h);
    }
  });

const roadTex = () =>
  canvasTex(
    256,
    512,
    (g, w, h) => {
      g.fillStyle = '#5b5f73';
      g.fillRect(0, 0, w, h);
      g.fillStyle = COL.yellow;
      for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 9, y + 24, 18, 72);
      for (let y = 0, i = 0; y < h; y += 64, i++) {
        g.fillStyle = i % 2 ? COL.white : COL.red;
        g.fillRect(0, y, 24, 64);
        g.fillRect(w - 24, y, 24, 64);
      }
    },
    [1, 10]
  );

const bannerTex = () =>
  canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = COL.yellow;
    g.beginPath();
    g.roundRect(8, 8, w - 16, h - 16, 60);
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = COL.red;
    g.stroke();
    g.font = '700 112px Fredoka, "Arial Rounded MT Bold", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const text = '¡ALMA CUMPLE 2!';
    let x = w / 2 - g.measureText(text).width / 2;
    g.textAlign = 'left';
    [...text].forEach((ch, i) => {
      g.fillStyle = [COL.red, COL.blue, COL.purple, COL.green, COL.orange][i % 5];
      g.fillText(ch, x, h / 2 + 6);
      x += g.measureText(ch).width;
    });
  });

function balloon(color, r = 0.45, withString = true) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), toon(color));
  body.scale.set(1, 1.15, 1);
  body.castShadow = true;
  g.add(body);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(r * 0.18, r * 0.25, 10), toon(color));
  knot.position.y = -r * 1.2;
  knot.rotation.x = Math.PI;
  g.add(knot);
  if (withString) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.6, 4), toon('#ffffff'));
    s.position.y = -r * 1.2 - 0.8;
    g.add(s);
  }
  return g;
}

export function createIntroScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#bfeaff', 45, 120);

  const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 300);
  scene.add(camera);

  // Luces
  scene.add(new THREE.HemisphereLight('#ffffff', '#9be06a', 1.4));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(8, 16, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
  scene.add(sun);

  // Pasto
  const ground = new THREE.Mesh(new THREE.CircleGeometry(140, 64), toon(COL.green));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Pista de carrera hacia la carpa
  const road = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 60), toon('#ffffff', { map: roadTex() }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, 34);
  road.receiveShadow = true;
  scene.add(road);

  // ---------- Carpa ----------
  const tent = new THREE.Group();
  scene.add(tent);

  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 4, 3, 96, 1, true),
    toon('#ffffff', { map: stripeTex(24), side: THREE.DoubleSide })
  );
  wall.position.y = 1.5;
  wall.castShadow = wall.receiveShadow = true;
  tent.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.7, 3.6, 96, 1, true),
    toon('#ffffff', { map: stripeTex(24), side: THREE.DoubleSide })
  );
  roof.position.y = 4.8;
  roof.castShadow = true;
  tent.add(roof);

  // Festones celestes
  const scGeo = new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const scMatA = toon(COL.blue, { side: THREE.DoubleSide });
  const scMatB = toon(COL.lightBlue, { side: THREE.DoubleSide });
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI * 2;
    const m = new THREE.Mesh(scGeo, i % 2 ? scMatA : scMatB);
    m.position.set(Math.sin(a) * 4.72, 3.02, Math.cos(a) * 4.72);
    m.rotation.y = a;
    m.scale.set(1.2, 0.8, 0.32);
    tent.add(m);
  }
  // Guirnalda de perlas amarillas
  const beadN = 144;
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 10, 8), toon(COL.yellow), beadN);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < beadN; i++) {
    const f = i / beadN;
    const a = f * Math.PI * 2;
    const y = 2.98 - 0.26 * Math.sin(Math.PI * ((f * 24) % 1));
    m4.makeTranslation(Math.sin(a) * 4.9, y, Math.cos(a) * 4.9);
    beads.setMatrixAt(i, m4);
  }
  tent.add(beads);

  // Punta, mástil y bandera
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.0, 32), toon(COL.blue));
  cap.position.y = 6.8;
  tent.add(cap);
  const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 32), toon(COL.yellow));
  capRing.rotation.x = Math.PI / 2;
  capRing.position.y = 6.32;
  tent.add(capRing);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), toon(COL.yellow));
  pole.position.y = 7.85;
  tent.add(pole);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), toon(COL.yellow));
  ball.position.y = 8.55;
  tent.add(ball);
  const flagGeo = new THREE.PlaneGeometry(1.3, 0.75, 16, 4);
  flagGeo.translate(0.65, 0, 0);
  const flagBase = flagGeo.attributes.position.array.slice();
  const flag = new THREE.Mesh(flagGeo, toon(COL.green, { side: THREE.DoubleSide }));
  flag.position.set(0.05, 8.12, 0);
  tent.add(flag);

  // Entrada
  const doorShape = new THREE.Shape();
  doorShape.moveTo(-1.4, 0);
  doorShape.quadraticCurveTo(-1.2, 2.2, 0, 2.6);
  doorShape.quadraticCurveTo(1.2, 2.2, 1.4, 0);
  doorShape.closePath();
  const door = new THREE.Mesh(new THREE.ShapeGeometry(doorShape, 24), new THREE.MeshBasicMaterial({ color: '#1d1238' }));
  door.position.set(0, 0.01, 4.03);
  tent.add(door);

  const curtainMat = toon(COL.blue, { side: THREE.DoubleSide });
  const makeFlap = (dir) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.75 * dir, 0);
    s.lineTo(1.4 * dir, 2.6);
    s.quadraticCurveTo(0.2 * dir, 2.2, 0, 0);
    const pivot = new THREE.Group();
    pivot.position.set(-1.4 * dir, 0.01, 4.06);
    pivot.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 16), curtainMat));
    tent.add(pivot);
    return pivot;
  };
  const flapL = makeFlap(1);
  const flapR = makeFlap(-1);

  // ---------- Arco de globos y cartel ----------
  const arch = new THREE.Group();
  arch.position.z = 10;
  scene.add(arch);
  for (let layer = 0; layer < 2; layer++) {
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const a = ((i + layer * 0.5) / n) * Math.PI;
      if (a > Math.PI) continue;
      const b = balloon(PARTY[(i + layer * 3) % PARTY.length], 0.42, false);
      b.position.set(Math.cos(a) * 3.1, Math.sin(a) * 3.4 + 0.45, layer ? -0.3 : 0.3);
      arch.add(b);
    }
  }
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.85),
    new THREE.MeshBasicMaterial({ map: bannerTex(), transparent: true, side: THREE.DoubleSide })
  );
  banner.position.set(0, 4.55, 0.55);
  arch.add(banner);
  // Repinta el cartel cuando cargue la tipografía
  document.fonts?.ready.then(() => {
    banner.material.map.dispose();
    banner.material.map = bannerTex();
    banner.material.needsUpdate = true;
  });

  // ---------- Globos flotantes ----------
  const floaters = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const b = balloon(PARTY[i % PARTY.length], 0.38 + Math.random() * 0.15);
    const base = new THREE.Vector3(side * (4.5 + Math.random() * 6), 2 + Math.random() * 4.5, -4 + Math.random() * 14);
    b.position.copy(base);
    scene.add(b);
    floaters.push({ obj: b, base, ph: Math.random() * 10 });
  }

  // ---------- Flores, árboles y nubes ----------
  const flowerN = 220;
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshToonMaterial(), flowerN);
  const col = new THREE.Color();
  for (let i = 0; i < flowerN; i++) {
    let x, z;
    do {
      x = (Math.random() - 0.5) * 70;
      z = -30 + Math.random() * 70;
    } while (Math.hypot(x, z) < 5.5 || (Math.abs(x) < 2.6 && z > 3));
    m4.makeTranslation(x, 0.1, z);
    flowers.setMatrixAt(i, m4);
    flowers.setColorAt(i, col.set(PARTY[i % PARTY.length]));
  }
  scene.add(flowers);

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 1.6, 8);
  const trunkMat = toon('#9c6b3f');
  const leafGeo = new THREE.SphereGeometry(1.4, 16, 12);
  const leafMats = [toon('#5fb336'), toon('#8fd14f'), toon('#4caf50')];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
    const r = 22 + Math.random() * 18;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r - 8;
    if (Math.abs(x) < 6 && z > 0) continue;
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.8;
    const leaves = new THREE.Mesh(leafGeo, leafMats[i % 3]);
    leaves.position.y = 2.4;
    leaves.castShadow = true;
    t.add(trunk, leaves);
    t.position.set(x, 0, z);
    t.scale.setScalar(0.8 + Math.random() * 0.8);
    scene.add(t);
  }

  const clouds = [];
  const cloudMat = toon('#ffffff');
  const cloudGeo = new THREE.SphereGeometry(1, 16, 12);
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const p = new THREE.Mesh(cloudGeo, cloudMat);
      p.position.set(j * 1.3 - 2.6, Math.sin(j) * 0.4, Math.random() * 0.6);
      p.scale.setScalar(1 + Math.sin((j / 4) * Math.PI) * 0.9);
      c.add(p);
    }
    c.position.set(-60 + Math.random() * 120, 14 + Math.random() * 8, -50 + Math.random() * 30);
    c.scale.setScalar(0.8 + Math.random());
    scene.add(c);
    clouds.push(c);
  }

  // ---------- Confeti ----------
  const confN = 280;
  const confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.12, 0.2),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    confN
  );
  const conf = [];
  for (let i = 0; i < confN; i++) {
    conf.push({
      p: new THREE.Vector3((Math.random() - 0.5) * 28, Math.random() * 14, -6 + Math.random() * 24),
      r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      vy: 0.6 + Math.random() * 1.2,
      spin: 1 + Math.random() * 3,
    });
    confetti.setColorAt(i, col.set(PARTY[i % PARTY.length]));
  }
  scene.add(confetti);
  const dummy = new THREE.Object3D();

  // ---------- Líneas de velocidad (pegadas a la cámara) ----------
  const SL = 420;
  const slPos = new Float32Array(SL * 6);
  const slCol = new Float32Array(SL * 6);
  const sl = [];
  for (let i = 0; i < SL; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.4 + Math.random() * 6;
    sl.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -3 - Math.random() * 90, len: 2 + Math.random() * 7 });
    col.set(i % 5 === 0 ? COL.yellow : i % 7 === 0 ? COL.lightBlue : '#ffffff');
    for (let k = 0; k < 2; k++) slCol.set([col.r, col.g, col.b], i * 6 + k * 3);
  }
  const slGeo = new THREE.BufferGeometry();
  slGeo.setAttribute('position', new THREE.BufferAttribute(slPos, 3));
  slGeo.setAttribute('color', new THREE.BufferAttribute(slCol, 3));
  const slMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const speedLines = new THREE.LineSegments(slGeo, slMat);
  speedLines.frustumCulled = false;
  camera.add(speedLines);

  // ---------- Cámara / loop ----------
  const start = new THREE.Vector3();
  const lookIdle = new THREE.Vector3(0, 4.0, 0);
  const look = new THREE.Vector3();
  const placeStart = () => {
    const aspect = container.clientWidth / container.clientHeight;
    start.set(0, 3.2, aspect < 0.8 ? 25 : aspect < 1.2 ? 19 : 16);
  };
  placeStart();

  let rush = null;
  const clock = new THREE.Clock();
  let raf = 0;
  let lineSpeed = 0;

  const smooth = (x) => x * x * (3 - 2 * x);
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // Bandera
    const fp = flagGeo.attributes.position.array;
    for (let i = 0; i < fp.length; i += 3) {
      const x = flagBase[i];
      fp[i + 2] = Math.sin(x * 4 - t * 6) * 0.12 * x;
    }
    flagGeo.attributes.position.needsUpdate = true;

    // Globos
    for (const f of floaters) {
      f.obj.position.y = f.base.y + Math.sin(t * 1.2 + f.ph) * 0.35;
      f.obj.rotation.z = Math.sin(t * 0.9 + f.ph) * 0.12;
    }
    arch.children.forEach((b, i) => (b.rotation.z = Math.sin(t * 1.5 + i) * 0.04));

    // Nubes
    for (const c of clouds) {
      c.position.x += dt * 0.6;
      if (c.position.x > 70) c.position.x = -70;
    }

    // Confeti
    for (let i = 0; i < confN; i++) {
      const c = conf[i];
      c.p.y -= c.vy * dt;
      c.p.x += Math.sin(t + i) * dt * 0.3;
      if (c.p.y < 0) c.p.y = 14;
      c.r.x += c.spin * dt;
      c.r.y += c.spin * 0.7 * dt;
      dummy.position.copy(c.p);
      dummy.rotation.copy(c.r);
      dummy.updateMatrix();
      confetti.setMatrixAt(i, dummy.matrix);
    }
    confetti.instanceMatrix.needsUpdate = true;

    if (!rush) {
      camera.position.set(start.x + Math.sin(t * 0.3) * 1.6, start.y + Math.sin(t * 0.6) * 0.15, start.z);
      camera.lookAt(lookIdle);
    } else {
      rush.t += dt;
      const k = clamp01(rush.t / rush.T);
      const e = 0.3 * k + 0.7 * k * k * k;
      camera.position.lerpVectors(rush.from, rush.to, e);
      look.lerpVectors(lookIdle, rush.lookTo, smooth(k));
      const shake = 0.07 * k;
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      camera.lookAt(look);
      camera.rotation.z += Math.sin(t * 25) * 0.012 * k;
      camera.fov = 50 + 62 * k * k;
      camera.updateProjectionMatrix();
      slMat.opacity = Math.min(1, k * 3) * 0.9;
      lineSpeed = 30 + 190 * k;

      const open = smooth(clamp01((k - 0.15) / 0.4));
      flapL.rotation.y = -1.35 * open;
      flapR.rotation.y = 1.35 * open;

      if (k > 0.8 && !rush.flashed) {
        rush.flashed = true;
        rush.onFlash?.();
      }
      if (k >= 1 && !rush.done) {
        rush.done = true;
        rush.onDone?.();
      }
    }

    // Actualiza líneas de velocidad
    if (slMat.opacity > 0) {
      for (let i = 0; i < SL; i++) {
        const s = sl[i];
        s.z += lineSpeed * dt;
        if (s.z > -1.5) s.z = -70 - Math.random() * 30;
        slPos.set([s.x, s.y, s.z, s.x, s.y, s.z - s.len * (0.5 + lineSpeed / 120)], i * 6);
      }
      slGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }
  frame();

  const onResize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    placeStart();
  };
  window.addEventListener('resize', onResize);

  return {
    rush({ onFlash, onDone, duration = 2.5 } = {}) {
      rush = {
        t: 0,
        T: duration,
        from: camera.position.clone(),
        to: new THREE.Vector3(0, 1.25, 3.6),
        lookTo: new THREE.Vector3(0, 1.2, -8),
        onFlash,
        onDone,
      };
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      scene.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
