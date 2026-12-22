import { draw } from "../lib/map";
import { lines } from "../lib/network";

/** The whole network as one faint drawing: the city behind every line page. */
export const GET = () =>
  new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -45 290 430"><path fill="none" stroke="#8a93a5" stroke-opacity=".45" stroke-width=".35" stroke-linejoin="round" d="${lines
      .filter((l) => l.shape)
      .map((l) => draw(l.shape!, 0.12))
      .join("")}"/></svg>`,
    { headers: { "Content-Type": "image/svg+xml" } },
  );
