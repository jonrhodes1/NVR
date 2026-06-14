const DEFAULT_STROKE = "#12161c";
const BASE_CENTER = 50;
const BASE_RADIUS = 18;

function attrsToString(attributes = {}) {
  return Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${key}="${value}"`)
    .join(" ");
}

function baseAttributes(attributes = {}) {
  return {
    stroke: DEFAULT_STROKE,
    "stroke-width": 4,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    fill: "none",
    ...attributes,
  };
}

function element(tag, attributes = {}) {
  return `<${tag} ${attrsToString(baseAttributes(attributes))} />`;
}

function point(x, y) {
  return `${x},${y}`;
}

function polygon(points, attributes = {}) {
  return element("polygon", {
    points: points.map(([x, y]) => point(x, y)).join(" "),
    ...attributes,
  });
}

// Every primitive is defined around the same 100x100 coordinate space and
// centered at 50,50. tileBuilder can then position and scale them without each
// shape needing its own placement rules.
export function circle(attributes = {}) {
  return element("circle", { cx: BASE_CENTER, cy: BASE_CENTER, r: BASE_RADIUS, ...attributes });
}

export function square(attributes = {}) {
  const side = BASE_RADIUS * 2;
  return element("rect", {
    x: BASE_CENTER - side / 2,
    y: BASE_CENTER - side / 2,
    width: side,
    height: side,
    ...attributes,
  });
}

export function triangle(attributes = {}) {
  return polygon([
    [BASE_CENTER, 28],
    [68, 70],
    [32, 70],
  ], attributes);
}

export function diamond(attributes = {}) {
  return polygon([
    [BASE_CENTER, 24],
    [72, BASE_CENTER],
    [BASE_CENTER, 76],
    [28, BASE_CENTER],
  ], attributes);
}

export function line(attributes = {}) {
  return element("line", {
    x1: 28,
    y1: BASE_CENTER,
    x2: 72,
    y2: BASE_CENTER,
    ...attributes,
  });
}

export function arrow(attributes = {}) {
  return element("path", {
    d: "M26 50 H64 M52 38 L74 50 L52 62",
    ...attributes,
  });
}

export function dot(attributes = {}) {
  return element("circle", {
    cx: BASE_CENTER,
    cy: BASE_CENTER,
    r: 5,
    fill: DEFAULT_STROKE,
    stroke: "none",
    ...attributes,
  });
}

export function cross(attributes = {}) {
  return element("path", {
    d: "M34 34 L66 66 M66 34 L34 66",
    ...attributes,
  });
}

export function chevron(attributes = {}) {
  return element("path", {
    d: "M34 40 L50 58 L66 40",
    ...attributes,
  });
}

export function lShape(attributes = {}) {
  return element("path", {
    d: "M36 28 V68 H68",
    ...attributes,
  });
}

export function bar(attributes = {}) {
  return element("rect", {
    x: 30,
    y: 44,
    width: 40,
    height: 12,
    ...attributes,
  });
}

export const PRIMITIVE_BUILDERS = {
  circle,
  square,
  triangle,
  diamond,
  line,
  arrow,
  dot,
  cross,
  chevron,
  "L-shape": lShape,
  bar,
};
