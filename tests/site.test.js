// What a reader would notice, checked on the built pages.
import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const dist = join(import.meta.dirname, "..", "dist");
const network = JSON.parse(readFileSync(join(dist, "..", "data", "transit_uio.json"), "utf8"));
const pages = globSync("**/*.html", { cwd: dist }).map((file) => ({
  file: file.replaceAll("\\", "/"),
  html: readFileSync(join(dist, file), "utf8"),
}));
const page = (file) => pages.find((p) => p.file === file).html;
const pageOf = (line) => page(`lineas/${line.id.replaceAll("_", "-")}/index.html`);

test("every line has a page with all its stops", () => {
  for (const line of network.lines) {
    const lists = pageOf(line).match(/<ol class="stops"[\s\S]*?<\/ol>/g);
    assert.deepEqual(
      lists.map((list) => list.match(/<li/g).length),
      [line.stopIds, line.returnStopIds].filter(Boolean).map((ids) => ids.length),
      line.id,
    );
  }
});

test("no link or file is missing", () => {
  for (const { file, html } of pages) {
    for (const [, path] of html.matchAll(/(?:href|src|action)="(\/[^"#?]*)/g)) {
      const target = join(dist, path, path.endsWith("/") ? "index.html" : "");
      assert.ok(existsSync(target), `${file} → ${path}`);
    }
  }
});

test("every page has its own title, a description and one h1", () => {
  const titles = new Set(pages.map((p) => p.html.match(/<title>(.*?)<\/title>/)[1]));
  assert.equal(titles.size, pages.length);
  for (const { file, html } of pages) {
    assert.match(html, /<meta name="description" content="[^"]{20,}/, file);
    assert.equal(html.match(/<h1/g).length, 1, file);
  }
});

test("a line says when it runs and how sure that is", () => {
  for (const line of network.lines) {
    const html = pageOf(line);
    assert.ok(html.includes(line.notes), line.id);
    const { cityHolidays } = line.schedule;
    const [, holidays, sunday] = html.match(
      /Domingo( y feriados)?\s*<span class="num"[^>]*>([^<]*)</,
    );
    assert.equal(!holidays, !!cityHolidays, line.id);
    assert.equal(/El\s+1 de enero empieza a las 08:00/.test(html), !!cityHolidays, line.id);
    const span = line.schedule.sunday;
    assert.equal(sunday.replace("~", ""), span ? `${span.start}–${span.end}` : "no circula");
    assert.equal(
      sunday.startsWith("~"),
      !!span &&
        (line.trust.hours === "estimado" ||
          /horario[^.;]* (aproximad|una estimaci)/i.test(line.notes)),
    );
  }
  assert.match(pageOf({ id: "trole_c2" }), /Domingo\s*<span class="num"[^>]*>no circula</);
});

test("every university has its page, with its neighbourhoods and lines that exist", () => {
  const { network: version, universities } = JSON.parse(
    readFileSync(join(dist, "..", "data", "universities.json"), "utf8"),
  );
  assert.equal(version, network.meta.version, "run tool/universities in mobile");
  const index = page("universidades/index.html");
  const ids = new Set(network.lines.map((l) => l.id));
  for (const { id, neighbourhoods } of universities) {
    const html = page(`universidades/${id}/index.html`);
    assert.ok(index.includes(`href="/universidades/${id}/"`), id);
    for (const { name, fastest, cheapest } of neighbourhoods) {
      assert.match(html, new RegExp(`<h3[^>]*>${name}</h3>`), `${id}: ${name}`);
      for (const line of [...fastest.lines, ...(cheapest?.lines ?? [])]) assert.ok(ids.has(line));
    }
  }
});

test("an unconfirmed fare says so", () => {
  const doubtful = new Set(network.fares.filter((f) => f.confirmed === false).map((f) => f.mode));
  assert.ok(doubtful.has("metro") && doubtful.has("interparroquial"));
  for (const line of network.lines) {
    const known = !doubtful.has(line.mode) || Boolean(line.sections);
    assert.equal(pageOf(line).includes("Por confirmar"), !known, line.id);
  }
});

test("a line that charges by the stretch says what each one costs", () => {
  const byStretch = network.lines.filter((l) => l.sections);
  assert.ok(byStretch.length > 0);
  const fares = page("tarifas/index.html");
  for (const line of network.lines) {
    const html = pageOf(line);
    const { points = [], full } = line.sections ?? {};
    assert.equal(html.includes('id="tramos"'), points.length > 1, line.id);
    if (line.sections) assert.ok(fares.includes(`/lineas/${line.id.replaceAll("_", "-")}/`));
    if (points.length < 2) continue;
    const table = html.match(/<table id="tramos"[\s\S]*?<\/table>/)[0];
    const shown = table
      .split("<tbody")
      .slice(1)
      .map((body) => [...body.matchAll(/\$(\d+\.\d\d)/g)].map((m) => Number(m[1])));
    assert.deepEqual(
      shown.map((prices) => prices.filter((_, i) => i % 2 === 0)),
      full.map((row, on) => row.filter((_, off) => off !== on)),
      line.id,
    );
  }
});

test("every line says who backs it, and a weak one warns first", () => {
  for (const line of network.lines) {
    const html = pageOf(line);
    assert.match(html, /La respaldan? (el|la|un|OpenStreetMap)/, line.id);
    const weak = line.trust.level === "debil";
    assert.equal(html.includes("Pocas fuentes confirman esta línea"), weak, line.id);
    if (line.trust.doubt) assert.ok(html.includes(line.trust.doubt), line.id);
    if (line.trust.price) assert.ok(html.includes(line.trust.price), line.id);
  }
});

test("nothing inline, nothing from other servers: the policy would block it", () => {
  for (const { file, html } of pages) {
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=")|<style| style="/, file);
    assert.doesNotMatch(html, /(?:src|<link[^>]*href)="https?:(?![^>]*canonical)/, file);
  }
});

test("the map has every line, and the stops of each", () => {
  const map = JSON.parse(readFileSync(join(dist, "mapa", "lineas.json"), "utf8"));
  assert.equal(map.features.length, network.lines.filter((l) => l.shape).length);
  for (const line of network.lines) {
    const file = join(dist, "mapa", "linea", `${line.id.replaceAll("_", "-")}.json`);
    const stops = JSON.parse(readFileSync(file, "utf8")).features;
    assert.equal(stops.length, new Set([...line.stopIds, ...(line.returnStopIds ?? [])]).size);
  }
  // Nobody else learns where one looks.
  for (const style of ["dia", "noche"]) {
    assert.doesNotMatch(readFileSync(join(dist, "mapa", `${style}.json`), "utf8"), /https?:\/\//);
  }
});
