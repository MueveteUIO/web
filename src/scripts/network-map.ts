/** The network over the map of the app. Everything comes from this site: nobody
 * else learns which part of the city one looks at. */
import type { Feature, FeatureCollection, MultiLineString, Point } from "geojson";
import {
  addProtocol,
  AttributionControl,
  LngLatBounds,
  Map as MapView,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
  type GeoJSONSource,
  type StyleSpecification,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { Protocol } from "pmtiles";
import { fold } from "../lib/text";

interface Line {
  path: string;
  name: string;
  /** What its page and the directory call it, in short. */
  badge: string;
  sign: string;
  mode: string;
  trunk: boolean;
  operator: string;
}
type Lines = FeatureCollection<MultiLineString, Line>;
type Drawn = Feature<MultiLineString, Line>;

const input = document.querySelector<HTMLInputElement>("#q")!;
const status = document.querySelector<HTMLElement>("#estado")!;
const list = document.querySelector<HTMLElement>("#lista")!;
const invitation = status.textContent!.trim();
const dark = matchMedia("(prefers-color-scheme: dark)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const none: FeatureCollection = { type: "FeatureCollection", features: [] };

setWorkerUrl(workerUrl);
addProtocol("pmtiles", new Protocol().tile);

/** With the version, nobody draws today's page with yesterday's network. */
const version = document.querySelector<HTMLElement>("#mapa")!.dataset["version"]!;
const lines: Lines = await (await fetch(`/mapa/lineas.json?${version}`)).json();
let chosen: Drawn | undefined;

const style = async () => {
  const text = await (await fetch(`/mapa/${dark.matches ? "noche" : "dia"}.json`)).text();
  return JSON.parse(text.replaceAll("{sitio}", `${location.origin}/mapa`)) as StyleSpecification;
};

const map = new MapView({
  container: "mapa",
  style: await style(),
  center: [-78.49, -0.19],
  zoom: 11,
  minZoom: 9,
  maxZoom: 17,
  maxBounds: [
    [-78.85, -0.6],
    [-78.1, 0.2],
  ],
  attributionControl: false,
  dragRotate: false,
  pitchWithRotate: false,
  locale: {
    "Map.Title": "Mapa de las líneas de Quito",
    "NavigationControl.ZoomIn": "Acercar",
    "NavigationControl.ZoomOut": "Alejar",
    "AttributionControl.ToggleAttribution": "Fuentes del mapa",
  },
});
map.touchZoomRotate.disableRotation();
map.addControl(new NavigationControl({ showCompass: false }), "top-right");
map.addControl(
  new AttributionControl({
    compact: true,
    customAttribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
  }),
);

/** The colour the site gives to something, as it looks now. */
function colour(variable: string) {
  const probe = document.body.appendChild(document.createElement("i"));
  probe.style.color = `var(--${variable})`;
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
}

const modes = [
  "metro",
  "trolebus",
  "ecovia",
  "corredor",
  "alimentador",
  "bus_urbano",
  "interparroquial",
];

const wide = (base: number): ExpressionSpecification => [
  "interpolate",
  ["linear"],
  ["zoom"],
  10,
  base,
  14,
  base * 2.2,
];

function draw() {
  const names = map.getLayer("names-rivers") ? "names-rivers" : undefined;
  const paint = ["match", ["get", "mode"]] as unknown[];
  for (const m of modes) paint.push(m, colour(m));
  paint.push(colour("ink"));
  const byMode = paint as unknown as ExpressionSpecification;
  const ring = colour("raised");
  const join = { "line-cap": "round", "line-join": "round" } as const;

  map.addSource("lines", { type: "geojson", data: lines });
  map.addSource("chosen", { type: "geojson", data: none });
  map.addSource("stops", { type: "geojson", data: none });
  for (const trunk of [false, true]) {
    map.addLayer(
      {
        id: trunk ? "trunk" : "buses",
        type: "line",
        source: "lines",
        filter: ["==", ["get", "trunk"], trunk],
        layout: join,
        paint: {
          "line-color": byMode,
          "line-width": wide(trunk ? 2.4 : 0.9),
          "line-opacity": trunk ? 1 : 0.6,
        },
      },
      names,
    );
  }
  map.addLayer(
    {
      id: "chosen-edge",
      type: "line",
      source: "chosen",
      layout: join,
      paint: { "line-color": ring, "line-width": wide(6) },
    },
    names,
  );
  map.addLayer(
    {
      id: "chosen",
      type: "line",
      source: "chosen",
      layout: join,
      paint: { "line-color": byMode, "line-width": wide(3.4) },
    },
    names,
  );
  map.addLayer({
    id: "stops",
    type: "circle",
    source: "stops",
    minzoom: 12,
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 2.5, 16, 6],
      // A corner nobody has mapped as a stop is hollow, as in the app.
      "circle-color": ["case", ["get", "corner"], ring, colour("ink")],
      "circle-stroke-color": ["case", ["get", "corner"], colour("ink"), ring],
      "circle-stroke-width": 1.5,
    },
  });
  map.addLayer({
    id: "stop-names",
    type: "symbol",
    source: "stops",
    minzoom: 14,
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["BarlowCondensed-SemiBold"],
      "text-size": 15,
      "text-anchor": "left",
      "text-offset": [0.7, 0],
    },
    paint: { "text-color": colour("ink"), "text-halo-color": ring, "text-halo-width": 1.6 },
  });
  show();
}

const source = (id: string) => map.getSource(id) as GeoJSONSource | undefined;

/** Draws the chosen line alone, with the great lines faint behind it. */
function show() {
  source("chosen")?.setData(chosen ?? none);
  map.setLayoutProperty("buses", "visibility", chosen ? "none" : "visible");
  map.setPaintProperty("trunk", "line-opacity", chosen ? 0.25 : 1);
  source("stops")?.setData(none);
  if (!chosen) return;
  const { path } = chosen.properties;
  fetch(`/mapa/linea/${path.split("/")[2]}.json?${version}`)
    .then((r) => r.json())
    .then((stops: FeatureCollection<Point>) => {
      if (chosen?.properties.path === path) source("stops")?.setData(stops);
    })
    .catch(() => {});
}

const element = (tag: string, text: string, kind = "") =>
  Object.assign(document.createElement(tag), { textContent: text, className: kind });

function badge(line: Line) {
  const tag = element("span", line.badge, "badge");
  tag.dataset["mode"] = line.mode;
  return tag;
}

function offer(found: Drawn[], words: string) {
  status.textContent = words;
  list.replaceChildren(
    ...found.map((line) => {
      const row = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.append(badge(line.properties), element("span", line.properties.sign));
      button.addEventListener("click", () => choose(line));
      row.append(button);
      return row;
    }),
  );
}

function choose(line: Drawn) {
  chosen = line;
  const { path, sign } = line.properties;
  history.replaceState(null, "", `#${path.split("/")[2]}`);
  show();
  const card = element("li", "", "chosen");
  const more = Object.assign(element("a", "Horario, tarifa y paradas"), { href: path });
  const back = Object.assign(element("button", "Ver todas las líneas"), { type: "button" });
  back.addEventListener("click", reset);
  card.append(badge(line.properties), element("strong", sign), more, back);
  status.textContent = "";
  list.replaceChildren(card);

  const box = new LngLatBounds();
  for (const way of line.geometry.coordinates) {
    for (const [lng, lat] of way) box.extend([lng!, lat!]);
  }
  const beside = document.querySelector(".panel")!.getBoundingClientRect();
  const covered = innerWidth > 736 ? beside.right : 0;
  map.fitBounds(box, {
    padding: { top: 48, right: 64, bottom: 48, left: covered + 32 },
    animate: !calm.matches,
  });
}

function reset() {
  chosen = undefined;
  input.value = "";
  history.replaceState(null, "", location.pathname);
  offer([], invitation);
  show();
  input.focus();
}

function search() {
  const words = fold(input.value).split(/\s+/).filter(Boolean);
  if (chosen) {
    chosen = undefined;
    history.replaceState(null, "", location.pathname);
    show();
  }
  if (!words.length) return offer([], invitation);
  const found = lines.features.filter(({ properties: p }) => {
    const text = fold(`${p.name} ${p.sign} ${p.operator}`);
    return words.every((w) => text.includes(w));
  });
  offer(
    found,
    found.length
      ? `${found.length} ${found.length === 1 ? "línea" : "líneas"}`
      : "Ninguna línea se llama así. Prueba con un barrio o con la cooperativa.",
  );
}

input.addEventListener("input", search);
input.form!.addEventListener("submit", (e) => e.preventDefault());

map.on("style.load", draw);
map.on("click", ({ point }) => {
  const near = map.queryRenderedFeatures(
    [
      [point.x - 9, point.y - 9],
      [point.x + 9, point.y + 9],
    ],
    { layers: ["buses", "trunk"] },
  );
  const ids = new Set(near.map((f) => f.id));
  const found = lines.features.filter((f) => ids.has(f.id));
  if (!found.length) {
    if (chosen) reset();
    status.textContent = "Por ahí no pasa ninguna línea que conozcamos.";
    return;
  }
  chosen = undefined;
  show();
  input.value = "";
  offer(
    found,
    found.length === 1 ? "Por ahí pasa una línea" : `Por ahí pasan ${found.length} líneas`,
  );
});
for (const id of ["buses", "trunk"]) {
  map.on("mouseenter", id, () => (map.getCanvas().style.cursor = "pointer"));
  map.on("mouseleave", id, () => (map.getCanvas().style.cursor = ""));
}
dark.addEventListener("change", async () => map.setStyle(await style()));

const asked = lines.features.find(
  (f) => f.properties.path === `/lineas/${location.hash.slice(1)}/`,
);
if (asked) map.once("load", () => choose(asked));
