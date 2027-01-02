import { simplify } from "../../lib/map";
import { isTrunk, lines, nameOf, pathOf } from "../../lib/network";

/** Every line for the map, in GeoJSON. Four metres of error are not seen. */
export const GET = () =>
  Response.json({
    type: "FeatureCollection",
    features: lines
      .filter((l) => l.shape)
      .map((l, i) => ({
        type: "Feature",
        id: i,
        properties: {
          path: pathOf(l),
          name: nameOf(l),
          badge: l.badge ? l.popularName : l.code,
          sign: l.sign ?? "",
          mode: l.mode,
          trunk: isTrunk(l),
          operator: l.operator,
        },
        geometry: {
          type: "MultiLineString",
          coordinates: [l.shape!, ...(l.returnShape ? [l.returnShape] : [])].map((way) =>
            simplify(
              way.map(([lat, lng]) => [lng, lat] as const),
              0.00004,
            ).map(([lng, lat]) => [+lng.toFixed(5), +lat.toFixed(5)]),
          ),
        },
      })),
  });
