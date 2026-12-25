import * as THREE from "three";

/** Chessmen built from small cubes. Each is a list of layers, bottom to top; a cube holds the shade it's painted in. */
type Tone = "body" | "dark" | "gold";
type Cells = Map<string, Tone>;
export const CUBE = 0.118;

const disc = (r: number, cut: number) => (x: number, z: number) => Math.abs(x) <= r && Math.abs(z) <= r && Math.abs(x) + Math.abs(z) <= 2 * r - cut;
const WIDE = disc(3, 2), BASE = disc(2, 0), ROUND = disc(2, 1), MID = disc(1, 0), PLUS = disc(1, 1), ONE = disc(0, 0);
type Layer = (x: number, z: number) => boolean;

function stack(layers: Layer[]): Cells {
  const cells: Cells = new Map();
  layers.forEach((l, y) => { for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (l(x, z)) cells.set(`${x},${y},${z}`, y === 1 ? "dark" : "body"); });
  return cells;
}
const paint = (cells: Cells, tone: Tone, list: [number, number, number][]) => { for (const [x, y, z] of list) cells.set(`${x},${y},${z}`, tone); return cells; };

const ring = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) === 2;
const MEN: Record<string, () => Cells> = {
  p: () => stack([WIDE, ROUND, MID, MID, PLUS, ROUND, MID, MID, PLUS].slice(0, 9)),
  r: () => stack([WIDE, WIDE, ROUND, MID, MID, MID, MID, BASE, BASE, (x, z) => ring(x, z) && (x + z) % 2 === 0]),
  b: () => {
    const c = stack([WIDE, WIDE, ROUND, MID, PLUS, PLUS, MID, ROUND, ROUND, MID, PLUS]);
    for (const [y, z] of [[8, 2], [9, 1], [8, 1]]) for (let x = 0; x <= 2; x++) c.delete(`${x},${y},${z}`);
    return paint(c, "gold", [[0, 11, 0]]);
  },
  q: () => paint(stack([WIDE, WIDE, ROUND, MID, MID, PLUS, PLUS, MID, MID, ROUND, BASE, (x, z) => ring(x, z) && (x + z) % 2 === 0]), "gold", [[0, 11, 0], [0, 12, 0]]),
  k: () => paint(stack([WIDE, WIDE, ROUND, MID, MID, MID, PLUS, MID, ROUND, BASE, ROUND, ONE]), "gold", [[0, 11, 0], [0, 12, 0], [-1, 13, 0], [0, 13, 0], [1, 13, 0], [0, 14, 0]]),
  n: () => {
    const c = stack([WIDE, WIDE]);
    const side: [number, number, number][] = [[2, -2, 1], [3, -2, 1], [4, -2, 0], [5, -2, 1], [6, -2, 3], [7, -2, 3], [8, -2, 2], [9, -1, 0]];
    for (const [y, a, b] of side) for (let z = a; z <= b; z++) for (let x = -1; x <= 1; x++) c.set(`${x},${y},${z}`, z === -2 && y > 3 ? "dark" : "body");
    for (const x of [-1, 1]) c.set(`${x},10,-1`, "body");
    return paint(c, "dark", [[-1, 7, 1], [1, 7, 1]]);
  },
};

const FACES: { n: [number, number, number]; c: [number, number, number][]; light: number }[] = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], light: 0.96 }, { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], light: 0.96 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], light: 1.04 }, { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], light: 0.8 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], light: 1 }, { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], light: 0.92 },
];
export const speck = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

const PAINT = {
  w: { body: "#f4ecd6", dark: "#d9c9a2", gold: "#eebb3d" },
  b: { body: "#34322f", dark: "#23211f", gold: "#e0a92e" },
};
const made = new Map<string, THREE.BufferGeometry>();

/** One mesh per kind and colour: only the faces you can see, each cube a slightly different shade. */
export function manGeometry(type: string, color: "w" | "b"): THREE.BufferGeometry {
  const key = type + color, had = made.get(key);
  if (had) return had;
  const cells = MEN[type](), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], shade = new THREE.Color();
  for (const [at, tone] of cells) {
    const [x, y, z] = at.split(",").map(Number);
    const wobble = 0.94 + speck(x, y, z) * 0.12;
    for (const f of FACES) {
      if (cells.has(`${x + f.n[0]},${y + f.n[1]},${z + f.n[2]}`)) continue;
      const n = pos.length / 3;
      shade.set(PAINT[color][tone]).multiplyScalar(wobble * f.light);
      for (const c of f.c) {
        pos.push((x + c[0] - 0.5) * CUBE, (y + c[1]) * CUBE, (z + c[2] - 0.5) * CUBE);
        nor.push(...f.n);
        col.push(shade.r, shade.g, shade.b);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  made.set(key, g);
  return g;
}

/** A small pixel picture for a block's face: one colour, speckled. `edge` paints the top rows (grass over dirt). */
export function pixels(base: string, rough: number, edge?: string, seed = 1): THREE.CanvasTexture {
  const n = 16, c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!, k = new THREE.Color();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const top = edge && y < 4 + Math.floor(speck(x, seed, 3) * 3);
    k.set(top ? edge : base).multiplyScalar(1 - rough / 2 + speck(x, y, seed) * rough);
    g.fillStyle = `#${k.getHexString()}`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
