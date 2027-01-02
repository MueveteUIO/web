import raw from "../../data/transit_uio.json";

export type Mode =
  "metro" | "trolebus" | "ecovia" | "corredor" | "alimentador" | "bus_urbano" | "interparroquial";

interface Span {
  start: string;
  end: string;
}

/** What a line that charges by the stretch costs, `[on][off]`. */
export interface Sections {
  validFrom: string;
  source: string;
  sourceName: string;
  points: string[];
  full: number[][];
  reduced: number[][];
}

export interface Line {
  id: string;
  code: string;
  mode: Mode;
  operator: string;
  popularName?: string;
  badge?: string;
  sign?: string;
  stopIds: string[];
  /** The way back, when it is known apart. */
  returnStopIds?: string[];
  oneWay: boolean;
  shape?: [number, number][];
  returnShape?: [number, number][];
  shapeInferred?: boolean;
  headwayMin: { peak: number; offPeak: number };
  sections?: Sections;
  /**
   * Null: it does not run that day. Holidays go by the Sunday, but the city's own
   * buses have a rule of their own (V005 in the database).
   */
  schedule: Record<"weekday" | "saturday" | "sunday", Span | null> & { cityHolidays?: true };
  /** How sure the route and the hours are, written for whoever rides it. */
  notes: string;
  verified: boolean;
  lastVerified: string;
}

export interface Stop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  parish?: string;
}

export interface Fare {
  mode: Mode;
  full: number;
  reduced: number;
  confirmed?: boolean;
  validFrom?: string;
  validUntil?: string;
}

const data = raw as unknown as {
  meta: { version: string; generatedAt: string };
  lines: Line[];
  stops: Stop[];
  fares: Fare[];
};

export const { meta, fares } = data;

/** In the order a rider thinks of them, with the name the city uses. */
export const modes: { id: Mode; name: string; plural: string }[] = [
  { id: "metro", name: "Metro", plural: "Metro" },
  { id: "trolebus", name: "Trolebús", plural: "Trolebús" },
  { id: "ecovia", name: "Ecovía", plural: "Ecovía" },
  { id: "corredor", name: "Corredor", plural: "Corredores" },
  { id: "alimentador", name: "Alimentador", plural: "Alimentadores" },
  { id: "bus_urbano", name: "Bus urbano", plural: "Buses urbanos" },
  { id: "interparroquial", name: "Interparroquial", plural: "A los valles" },
];
const order = new Map(modes.map((m, i) => [m.id, i]));

export const modeOf = (line: Line) => modes.find((m) => m.id === line.mode)!;

/** The four systems with their own lanes: the skeleton of the city. */
export const isTrunk = (line: Line) =>
  ["metro", "trolebus", "ecovia", "corredor"].includes(line.mode);

const letters = new Intl.Collator("es", { numeric: true });

/** What a rider calls it: "Águila Dorada Roldós", "Ecovía E1". */
export const nameOf = (line: Line) => line.badge ?? `${line.popularName} ${line.code}`;

export const lines = [...data.lines].sort(
  (a, b) => order.get(a.mode)! - order.get(b.mode)! || letters.compare(nameOf(a), nameOf(b)),
);

export const pathOf = (line: Line) => `/lineas/${line.id.replaceAll("_", "-")}/`;

/** OpenStreetMap's shorthand in plain Spanish. The same rules as the app
 * (`Stop.readableName`). */
function readable({ name, parish }: Stop): string {
  const unnamed = /^Parada s\/n\s*(?:[–-]\s*(.+))?$/i.exec(name);
  if (unnamed || /^(NA|\d+)$/.test(name)) {
    const where = unnamed?.[1] ?? parish;
    return where ? `Parada en ${where}` : "Parada sin nombre";
  }
  const toward = { N: "norte", S: "sur", E: "este", O: "oeste" };
  return name
    .replace(/^De (?=(Las|Los|La) )/, "")
    .replace(/\s+[NSEO]-([NSEO])$/, (_, to: keyof typeof toward) => ` hacia el ${toward[to]}`);
}

const stopById = new Map(data.stops.map((s) => [s.id, { ...s, name: readable(s) }]));
const named = (ids: string[]) => ids.map((id) => stopById.get(id)!);
export const stopsOf = (line: Line) => named(line.stopIds);
export const returnStopsOf = (line: Line) => named(line.returnStopIds ?? []);

const linesByStop = Map.groupBy(
  lines.flatMap((line) =>
    [...line.stopIds, ...(line.returnStopIds ?? [])].map((stop) => ({ line, stop })),
  ),
  (pair) => pair.stop,
);
export const connections = (stop: Stop, except: Line) => [
  ...new Set((linesByStop.get(stop.id) ?? []).map((p) => p.line).filter((l) => l.id !== except.id)),
];

export const NEW_FARES = "2027-01-01";

/** The fare in force on a day (`YYYY-MM-DD`). */
export const fareOn = (mode: Mode, day: string) =>
  fares.find(
    (f) => f.mode === mode && (f.validFrom ?? "0") <= day && day <= (f.validUntil ?? "9999-12-31"),
  )!;

export const money = (usd: number) => `$${usd.toFixed(2)}`;

/** "$0.40", or "$0.40–$1.45" when it depends on the stretch. */
export function moneyRange(prices: number[]): string {
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return low === high ? money(low) : `${money(low)}–${money(high)}`;
}

/** The lines that charge by the stretch, the dearest first. */
export const rural = lines
  .flatMap((line) => (line.sections ? [{ line, sections: line.sections }] : []))
  .sort((a, b) => Math.max(...b.sections.full.flat()) - Math.max(...a.sections.full.flat()));

/** No accents, no capitals: "la marin" finds "La Marín". */
export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
