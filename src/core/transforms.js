import { cloneTile } from "./tileBuilder.js";

const POSITION_ROTATION = {
  n: "e",
  e: "s",
  s: "w",
  w: "n",
  ne: "se",
  se: "sw",
  sw: "nw",
  nw: "ne",
  c: "c",
};

const MIRROR_X = {
  n: "n",
  s: "s",
  e: "w",
  w: "e",
  ne: "nw",
  nw: "ne",
  se: "sw",
  sw: "se",
  c: "c",
};

const MIRROR_Y = {
  n: "s",
  s: "n",
  e: "e",
  w: "w",
  ne: "se",
  nw: "sw",
  se: "ne",
  sw: "nw",
  c: "c",
};

export function rotate(tile, angle = 90) {
  const next = cloneTile(tile);
  next.rotation = ((next.rotation ?? 0) + angle + 360) % 360;
  return next;
}

export function mirrorX(tile) {
  const next = cloneTile(tile);
  next.positions = next.positions.map((position) => MIRROR_X[position] ?? position);
  next.symmetry = "mirrorX";
  return next;
}

export function mirrorY(tile) {
  const next = cloneTile(tile);
  next.positions = next.positions.map((position) => MIRROR_Y[position] ?? position);
  next.symmetry = "mirrorY";
  return next;
}

export function toggleFill(tile) {
  const next = cloneTile(tile);
  next.fill = !next.fill;
  return next;
}

export function incrementCount(tile) {
  const next = cloneTile(tile);
  next.count = Math.min(4, (next.count ?? 1) + 1);
  return next;
}

export function shiftPositionClockwise(tile) {
  const next = cloneTile(tile);
  next.positions = next.positions.map((position) => POSITION_ROTATION[position] ?? position);
  return next;
}

export function scaleUp(tile) {
  const next = cloneTile(tile);
  next.size = Math.min(28, (next.size ?? 20) + 4);
  return next;
}

export function scaleDown(tile) {
  const next = cloneTile(tile);
  next.size = Math.max(12, (next.size ?? 20) - 4);
  return next;
}
