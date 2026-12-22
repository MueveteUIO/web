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

test("an unconfirmed fare says so", () => {
  const doubtful = new Set(network.fares.filter((f) => f.confirmed === false).map((f) => f.mode));
  assert.ok(doubtful.has("metro") && doubtful.has("interparroquial"));
  for (const line of network.lines) {
    assert.equal(pageOf(line).includes("Por confirmar"), doubtful.has(line.mode), line.id);
  }
});

test("unverified lines say so", () => {
  for (const line of network.lines) {
    assert.equal(pageOf(line).includes("nadie los ha verificado"), !line.verified, line.id);
  }
});

test("nothing inline, nothing from other servers: the policy would block it", () => {
  for (const { file, html } of pages) {
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=")|<style| style="/, file);
    assert.doesNotMatch(html, /(?:src|<link[^>]*href)="https?:(?![^>]*canonical)/, file);
  }
});
