import raw from "../../data/universities.json";
import { lines, type Line } from "./network";

/** A way to a neighbourhood. Without lines, it is a walk. */
export interface Way {
  minutes: number;
  fare: number;
  lines: Line[];
}

export interface Neighbourhood {
  name: string;
  at: [number, number];
  /** The quickest first, and then the cheapest when it is another. */
  ways: Way[];
}

export interface University {
  id: string;
  name: string;
  short: string;
  at: [number, number];
  /** What the bus reaches, by minutes: areas as rings, the holes after the edge. */
  reach: { minutes: number; areas: [number, number][][][] }[];
  neighbourhoods: Neighbourhood[];
}

interface RawWay {
  minutes: number;
  fare: number;
  lines: string[];
}

const data = raw as unknown as {
  network: string;
  leaving: string;
  universities: (Omit<University, "neighbourhoods"> & {
    neighbourhoods: {
      name: string;
      at: [number, number];
      fastest: RawWay;
      cheapest?: RawWay;
    }[];
  })[];
};

const lineById = new Map(lines.map((l) => [l.id, l]));
const way = ({ minutes, fare, lines }: RawWay): Way => ({
  minutes,
  fare,
  lines: lines.map((id) => lineById.get(id)!),
});

/** Nobody pays twice to arrive this many minutes before. */
const SAME = 3;

export const steps = data.universities[0]!.reach.map((r) => r.minutes);

export const universities: University[] = data.universities
  .map((u) => ({
    ...u,
    neighbourhoods: u.neighbourhoods
      .map(({ name, at, fastest, cheapest }) => ({
        name,
        at,
        ways: !cheapest
          ? [way(fastest)]
          : cheapest.minutes - fastest.minutes <= SAME
            ? [way(cheapest)]
            : [way(fastest), way(cheapest)],
      }))
      .sort((a, b) => a.ways[0]!.minutes - b.ways[0]!.minutes),
  }))
  .sort((a, b) => a.short.localeCompare(b.short, "es"));

export const pathOf = (u: University) => `/universidades/${u.id}/`;

/** The neighbourhoods one gets to in that many minutes. */
export const within = (u: University, minutes: number) =>
  u.neighbourhoods.filter((n) => n.ways[0]!.minutes <= minutes);
