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
function simplify(points: Point[], tolerance: number): Point[] {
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
