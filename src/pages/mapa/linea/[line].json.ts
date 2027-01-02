import type { APIRoute } from "astro";
import { lines, pathOf, returnStopsOf, stopsOf, type Line } from "../../../lib/network";

export const getStaticPaths = () =>
  lines.map((line) => ({ params: { line: pathOf(line).split("/")[2]! }, props: { line } }));

/** The stops of a line, asked for when somebody chooses it. */
export const GET: APIRoute<{ line: Line }> = ({ props: { line } }) => {
  const stops = new Map([...stopsOf(line), ...returnStopsOf(line)].map((s) => [s.id, s]));
  return Response.json({
    type: "FeatureCollection",
    features: [...stops.values()].map((s) => ({
      type: "Feature",
      properties: { name: s.name, corner: !!s.approx },
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
    })),
  });
};
