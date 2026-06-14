import { PRIMITIVE_BUILDERS, bar, chevron, cross, dot, line } from "./svgPrimitives.js";

const VIEW_BOX = "0 0 100 100";
const TILE_BOUNDARY = { min: 6, max: 94 };
let clipCounter = 0;

const POSITION_MAP = {
  c: { x: 50, y: 50 },
  n: { x: 50, y: 24 },
  s: { x: 50, y: 76 },
  e: { x: 76, y: 50 },
  w: { x: 24, y: 50 },
  ne: { x: 72, y: 28 },
  nw: { x: 28, y: 28 },
  se: { x: 72, y: 72 },
  sw: { x: 28, y: 72 },
};

const DEFAULT_POSITIONS = {
  1: ["c"],
  2: ["w", "e"],
  3: ["w", "c", "e"],
  4: ["nw", "ne", "sw", "se"],
};

const INTERNAL_MARK_BUILDERS = {
  dot: (strokeWeight) => dot({ r: 4 }),
  cross: (strokeWeight) => cross({ "stroke-width": Math.max(2, strokeWeight - 1) }),
  bar: () => bar({ x: 38, y: 46, width: 24, height: 8, fill: "#12161c", stroke: "none" }),
  line: (strokeWeight) => line({
    x1: 39,
    y1: 50,
    x2: 61,
    y2: 50,
    "stroke-width": Math.max(2, strokeWeight - 1),
  }),
  chevron: (strokeWeight) => chevron({
    d: "M41 45 L50 55 L59 45",
    "stroke-width": Math.max(2, strokeWeight - 1),
  }),
};

export function buildTileSVG(tile, options = {}) {
  const clipId = options.clipId || `tile-clip-${clipCounter += 1}`;
  const content = buildTileContent(tile);
  return `
    <svg class="tile-svg" viewBox="${VIEW_BOX}" aria-hidden="true">
      <defs>
        <clipPath id="${clipId}">
          <rect x="0" y="0" width="100" height="100" />
        </clipPath>
      </defs>
      <g clip-path="url(#${clipId})">
        ${content}
      </g>
    </svg>
  `;
}

export function buildTileContent(tile) {
  const positions = getActivePositions(tile);
  const strokeWeight = clamp(tile.strokeWeight ?? 4, 2, 8);
  const primitive = getPrimitive(tile.shapeType);
  const fill = tile.fill ? "#12161c" : "none";
  const rotation = normalizeRotation(tile.rotation ?? 0);
  const scale = getScale(tile.size ?? 20);
  const symmetry = tile.symmetry || null;
  const markBuilder = INTERNAL_MARK_BUILDERS[tile.internalMark] || null;

  return positions.map(({ x, y }) => {
    const bounded = keepInsideBounds({ x, y }, scale, strokeWeight);
    const main = primitive({
      fill,
      "stroke-width": strokeWeight,
    });
    const mark = markBuilder ? markBuilder(strokeWeight) : "";

    return [
      `<g transform="${composeTransform(bounded.x, bounded.y, rotation, scale, symmetry)}">`,
      main,
      mark,
      "</g>",
    ].join("");
  }).join("");
}

export function serializeTile(tile) {
  return JSON.stringify({
    shapeType: tile.shapeType,
    count: tile.count,
    rotation: normalizeRotation(tile.rotation ?? 0),
    fill: Boolean(tile.fill),
    size: tile.size,
    positions: getPositions(tile).slice(0, tile.count ?? getPositions(tile).length),
    strokeWeight: tile.strokeWeight,
    internalMark: tile.internalMark || null,
    symmetry: tile.symmetry || null,
  });
}

export function cloneTile(tile) {
  return {
    ...tile,
    positions: [...getPositions(tile)],
  };
}

export function getPositions(tile) {
  if (tile.positions?.length) {
    return tile.positions;
  }

  const count = clamp(Math.round(tile.count ?? 1), 1, 4);
  return DEFAULT_POSITIONS[count];
}

function getActivePositions(tile) {
  const positions = getPositions(tile);
  const count = clamp(Math.round(tile.count ?? positions.length), 1, positions.length);
  return positions
    .slice(0, count)
    .map((key) => POSITION_MAP[key] ?? POSITION_MAP.c);
}

function getPrimitive(shapeType) {
  return PRIMITIVE_BUILDERS[shapeType] || PRIMITIVE_BUILDERS.circle;
}

function composeTransform(x, y, rotation, scale, symmetry) {
  return [
    `translate(${x} ${y})`,
    symmetry === "mirrorX" ? "scale(-1 1)" : "",
    symmetry === "mirrorY" ? "scale(1 -1)" : "",
    `rotate(${rotation})`,
    `scale(${scale})`,
    "translate(-50 -50)",
  ].filter(Boolean).join(" ");
}

function getScale(size) {
  return clamp(size, 12, 24) / 20;
}

function keepInsideBounds(position, scale, strokeWeight) {
  const baseHalfExtent = 26;
  const margin = baseHalfExtent * scale + strokeWeight;
  return {
    x: clamp(position.x, TILE_BOUNDARY.min + margin, TILE_BOUNDARY.max - margin),
    y: clamp(position.y, TILE_BOUNDARY.min + margin, TILE_BOUNDARY.max - margin),
  };
}

function normalizeRotation(value) {
  return ((value % 360) + 360) % 360;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
