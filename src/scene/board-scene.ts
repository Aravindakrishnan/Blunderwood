import { Chess } from "chess.js";
import * as THREE from "three";
import { manGeometry, pixels, speck } from "./voxels";

export type Step = { uci: string; tone?: "bad" | "mate"; sign?: string };
export type Told = { step: number; sign: string | null; tone: "bad" | "mate" | null };

type Man = { mesh: THREE.Mesh; sq: string; color: "w" | "b"; type: string };
type Move = { man: Man; from: THREE.Vector3; to: THREE.Vector3; at: number; long: number; lift: number };

const place = (sq: string) => new THREE.Vector3("abcdefgh".indexOf(sq[0]) - 3.5, 0, 4.5 - Number(sq[1]));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The floating board: plays the end of a game, stops at the moves that lost it, and starts over. */
export function boardScene(canvas: HTMLCanvasElement, sign: HTMLElement, start: string, steps: Step[], told: (t: Told) => void, still: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 100);
  const world = new THREE.Group();
  scene.add(world);
  scene.add(new THREE.HemisphereLight("#ffffff", "#a9a49a", 2.2));
  const sun = new THREE.DirectionalLight("#fff1d6", 2.7);
  sun.position.set(-7, 13, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const textures: THREE.Texture[] = [];
  const mat = (map: THREE.Texture) => { textures.push(map); return new THREE.MeshLambertMaterial({ map }); };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const grassTop = mat(pixels("#4b4a49", 0.2, undefined, 5)), grassSide = mat(pixels("#343332", 0.24, "#464544", 6)), dirt = mat(pixels("#313030", 0.26, undefined, 7)), rock = mat(pixels("#222222", 0.3, undefined, 8));
  const cream = mat(pixels("#e9e2d4", 0.07, undefined, 2)), sage = mat(pixels("#8f8677", 0.12, undefined, 3)), plank = mat(pixels("#6b5136", 0.2, undefined, 4));
  type Blocks = { m: THREE.Material | THREE.Material[]; at: [number, number, number][] };
  const sets: Record<string, Blocks> = {
    cream: { m: cream, at: [] }, sage: { m: sage, at: [] }, plank: { m: plank, at: [] },
    grass: { m: [grassSide, grassSide, grassTop, dirt, grassSide, grassSide], at: [] }, dirt: { m: dirt, at: [] }, rock: { m: rock, at: [] },
  };
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) sets[(x + z) % 2 ? "sage" : "cream"].at.push([x - 3.5, -0.5, z - 3.5]);
  // The rim, and an island hanging under it that gets narrower and rougher as it goes down.
  for (let x = -7; x <= 6; x++) for (let z = -7; z <= 6; z++) {
    const cx = x + 0.5, cz = z + 0.5, out = Math.max(Math.abs(cx), Math.abs(cz)), round = Math.hypot(cx, cz), r = speck(x, z, 9);
    if (out > 4 && out < 5) sets.plank.at.push([cx, -0.62, cz]);
    else if (out > 5 && round < 7.1 + r * 0.9) sets.grass.at.push([cx, -0.86, cz]);
    if (round < 7.4) {
      const deep = Math.round((7.6 - round) * 0.62 + r * 1.7);
      for (let y = 1; y <= deep; y++) if (out > 3.6 || y > deep - 1) sets[y <= 1 + r * 1.5 ? "dirt" : "rock"].at.push([cx, -0.86 - y, cz]);
    }
  }
  const m4 = new THREE.Matrix4();
  for (const s of Object.values(sets)) {
    const mesh = new THREE.InstancedMesh(box, s.m, s.at.length);
    s.at.forEach((p, i) => mesh.setMatrixAt(i, m4.makeTranslation(...p)));
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
  }
  // A few lanterns and two clouds.
  const small = (color: string, w: number, h: number, d: number, x: number, y: number, z: number, into: THREE.Object3D = world, shadow = true) => {
    const mesh = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color }));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    into.add(mesh);
    return mesh;
  };
  for (const [x, z, c] of [[-5.6, 2.3, "#ffd166"], [-5.3, 3.1, "#ffe09a"], [5.7, 1.4, "#ffb84d"], [2.4, 5.6, "#ffd166"], [-2.7, 5.4, "#ffb84d"], [5.4, -2.2, "#ffe09a"], [-5.7, -1.2, "#ffb84d"]] as const) {
    small("#6b5136", 0.07, 0.34, 0.07, x, -0.2, z);
    small(c, 0.2, 0.16, 0.2, x, 0.02, z);
  }
  const clouds = [[-6.2, 2.4, -7.5, 0.9], [6.6, 2.9, -7, 0.7]].map(([x, y, z, s]) => {
    const g = new THREE.Group();
    small("#ffffff", 3, 0.55, 1.5, 0, 0, 0, g, false);
    small("#ffffff", 1.7, 0.55, 1.2, 0.7, 0.42, -0.1, g, false);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    scene.add(g);
    return g;
  });

  const tile = (color: string) => {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    t.rotation.x = -Math.PI / 2;
    t.position.y = 0.012;
    world.add(t);
    return t;
  };
  const fromTile = tile("#ffd166"), toTile = tile("#ffd166");

  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  let men: Man[] = [];
  const set = (fen: string) => {
    men.forEach((m) => world.remove(m.mesh));
    men = [];
    for (const row of new Chess(fen).board()) for (const p of row) {
      if (!p) continue;
      const mesh = new THREE.Mesh(manGeometry(p.type, p.color), paint);
      mesh.position.copy(place(p.square));
      mesh.rotation.y = p.color === "w" ? Math.PI : 0;
      mesh.castShadow = mesh.receiveShadow = true;
      world.add(mesh);
      men.push({ mesh, sq: p.square, color: p.color, type: p.type });
    }
  };

  let moving: Move[] = [], gone: { mesh: THREE.Mesh; at: number }[] = [], step = 0, next = 1200, clock = 0, signAt: THREE.Vector3 | null = null, glow = 0, arrive = 1;
  const say = (s: Step | null, n: number, at: THREE.Vector3 | null) => { signAt = at; told({ step: n, sign: s?.sign ?? null, tone: s?.tone ?? null }); };
  const reset = () => { set(start); moving = []; gone = []; step = 0; glow = 0; arrive = 0; say(null, 0, null); };
  function play(quick = false) {
    const s = steps[step], man = men.find((m) => m.sq === s.uci.slice(0, 2)), dead = men.find((m) => m.sq === s.uci.slice(2, 4)), to = place(s.uci.slice(2, 4));
    step++;
    if (!man) return;
    if (dead) { men = men.filter((m) => m !== dead); if (quick) world.remove(dead.mesh); else gone.push({ mesh: dead.mesh, at: clock + 330 }); }
    man.sq = s.uci.slice(2, 4);
    const color = s.tone === "bad" ? "#e0483d" : s.tone === "mate" ? "#e0483d" : "#ffd166";
    for (const t of [fromTile, toTile]) (t.material as THREE.MeshBasicMaterial).color.set(color);
    fromTile.position.set(man.mesh.position.x, 0.012, man.mesh.position.z);
    toTile.position.set(to.x, 0.012, to.z);
    glow = 1;
    if (quick) man.mesh.position.copy(to);
    else moving.push({ man, from: man.mesh.position.clone(), to, at: clock, long: 560, lift: man.type === "n" ? 1.5 : 0.75 });
    say(s, step, s.sign ? to.clone().setY(2) : null);
  }

  const v = new THREE.Vector3();
  let w = 0, h = 0, tilt = 0, tiltTo = 0;
  function size() {
    const b = canvas.parentElement!.getBoundingClientRect();
    if (!b.width || (b.width === w && b.height === h)) return;
    w = b.width; h = b.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Far enough that the island always fits, in a wide space or a narrow one.
    const far = Math.max(32, 39.5 / camera.aspect);
    camera.position.set(0, far * 0.62, far * 0.79);
    camera.lookAt(0, -1.1, 0);
    camera.updateProjectionMatrix();
  }
  function draw(ms: number) {
    size();
    clock += ms;
    if (!still && clock >= next) {
      if (step >= steps.length) { reset(); next = clock + 1500; }
      else { play(); const s = steps[step - 1]; next = clock + (s.tone === "mate" ? 4600 : s.tone ? 3400 : 1050); }
    }
    arrive = Math.min(1, arrive + ms / 500);
    if (arrive < 1) men.forEach((m, i) => m.mesh.scale.setScalar(smooth(Math.max(0, Math.min(1, arrive * 1.6 - (i % 8) * 0.07)))));
    else men.forEach((m) => m.mesh.scale.setScalar(1));
    moving = moving.filter((m) => {
      const t = Math.min(1, (clock - m.at) / m.long);
      m.man.mesh.position.lerpVectors(m.from, m.to, smooth(t));
      m.man.mesh.position.y = Math.sin(Math.PI * t) * m.lift;
      return t < 1;
    });
    gone = gone.filter((g) => {
      const t = Math.max(0, Math.min(1, (clock - g.at) / 260));
      g.mesh.scale.setScalar(1 - t);
      g.mesh.rotation.z = t * 1.2;
      if (t === 1) world.remove(g.mesh);
      return t < 1;
    });
    for (const t of [fromTile, toTile]) (t.material as THREE.MeshBasicMaterial).opacity = glow * (t === toTile ? 0.72 : 0.4);
    tilt += (tiltTo - tilt) * Math.min(1, ms / 350);
    world.rotation.y = -0.5 + (still ? 0 : Math.sin(clock / 5200) * 0.09) + tilt * 0.16;
    world.position.y = still ? 0 : Math.sin(clock / 1900) * 0.07;
    clouds.forEach((c, i) => { c.position.x = [-6.2, 6.6][i] + (still ? 0 : Math.sin(clock / 9000 + i * 2) * 0.7); });
    renderer.render(scene, camera);
    if (signAt) {
      v.copy(signAt).applyMatrix4(world.matrixWorld).project(camera);
      const half = sign.offsetWidth / 2 + 8, x = Math.max(half, Math.min(w - half, (v.x / 2 + 0.5) * w));
      sign.style.transform = `translate(${x.toFixed(1)}px, ${((0.5 - v.y / 2) * h).toFixed(1)}px) translate(-50%, -100%)`;
      sign.style.opacity = "1";
    } else sign.style.opacity = "0";
  }

  reset();
  arrive = still ? 1 : 0;
  if (still) { const at = steps.findLastIndex((s) => s.tone === "bad"); while (step <= at) play(true); }
  let frame = 0, last = 0, running = false;
  const loop = (now: number) => { frame = requestAnimationFrame(loop); draw(Math.min(60, now - (last || now))); last = now; };
  const watch = new ResizeObserver(() => { if (!running) draw(0); });
  watch.observe(canvas.parentElement!);
  return {
    run(on: boolean) {
      if (still || on === running) { if (still) draw(0); return; }
      running = on;
      last = 0;
      if (on) frame = requestAnimationFrame(loop); else cancelAnimationFrame(frame);
    },
    lean(x: number) { tiltTo = x; },
    close() { cancelAnimationFrame(frame); watch.disconnect(); textures.forEach((t) => t.dispose()); renderer.dispose(); },
  };
}
