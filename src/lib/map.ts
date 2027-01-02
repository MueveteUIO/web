/** Quito on paper. One unit is a thousandth of a degree (111 m); y = 0 is the
 * equator, where a degree measures the same in both directions. */
export const x = (lng: number) => (lng + 78.6) * 1000;
export const y = (lat: number) => -lat * 1000;

type Point = readonly [number, number];

const fromLine = ([px, py]: Point, [ax, ay]: Point, [bx, by]: Point) => {
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};

/** Douglas–Peucker: the same drawing with fewer points. */
export function simplify(points: Point[], tolerance: number): Point[] {
  if (points.length < 3) return points;
  const [first, last] = [points[0]!, points.at(-1)!];
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = fromLine(points[i]!, first, last);
    if (d > far) [far, index] = [d, i];
  }
  if (far <= tolerance) return [first, last];
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ];
}

/** An SVG path of a `[lat, lng]` shape. */
export function draw(shape: readonly (readonly [number, number])[], tolerance = 0.1): string {
  const points = simplify(
    shape.map(([lat, lng]) => [x(lng), y(lat)] as const),
    tolerance,
  );
  return "M" + points.map(([px, py]) => `${+px.toFixed(1)} ${+py.toFixed(1)}`).join("L");
}

/** A view box around a shape, never closer than [min] units. */
export function frame(shape: readonly (readonly [number, number])[], min = 40) {
  const xs = shape.map((p) => x(p[1]));
  const ys = shape.map((p) => y(p[0]));
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const side = Math.max(w, h, min) * 1.16;
  return { left: left + w / 2 - side / 2, top: top + h / 2 - side / 2, side };
}

/** An SVG path of areas given as rings, the holes after the edge. */
export const fill = (areas: readonly (readonly [number, number])[][][], tolerance = 0.1) =>
  areas.flatMap((rings) => rings.map((ring) => draw(ring, tolerance) + "Z")).join("");

export interface Label {
  text: string;
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
}

/** Names beside their dots, in a square of [side], without one over another.
 * The first ones choose first, and whoever finds no room goes without. */
export function place(
  dots: { text: string; x: number; y: number; r: number }[],
  size: number,
  side: number,
): Label[] {
  type Box = [left: number, top: number, right: number, bottom: number];
  const hit = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const taken: Box[] = dots.map(({ x, y, r }) => [x - r, y - r, x + r, y + r]);
  const labels: Label[] = [];
  for (const { text, x, y, r } of dots) {
    // Barlow Condensed is narrow: under half an em for a letter.
    const w = text.length * size * 0.46;
    const [h, gap] = [size * 0.9, r + size * 0.25];
    const options: [Label["anchor"], number, number, number][] = [
      ["start", x + gap, y, x + gap],
      ["end", x - gap, y, x - gap - w],
      ["middle", x, y - gap - h / 2, x - w / 2],
      ["middle", x, y + gap + h / 2, x - w / 2],
    ];
    for (const [anchor, tx, ty, left] of options) {
      const box: Box = [left, ty - h / 2, left + w, ty + h / 2];
      const air = size / 2;
      const inside = Math.min(box[0], box[1]) >= air && Math.max(box[2], box[3]) <= side - air;
      if (!inside || taken.some((t) => hit(t, box))) continue;
      taken.push(box);
      labels.push({ text, x: tx, y: ty + size * 0.33, anchor });
      break;
    }
  }
  return labels;
}
