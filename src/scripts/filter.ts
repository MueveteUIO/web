/** Narrows the directory while typing. Without JavaScript the whole list is
 * there. */
const input = document.querySelector<HTMLInputElement>("#q")!;
const count = document.querySelector<HTMLElement>("#cuenta")!;
const rows = [...document.querySelectorAll<HTMLElement>("[data-find]")];
const groups = [...document.querySelectorAll<HTMLElement>("[data-group]")];
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

function apply() {
  const words = fold(input.value).split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const row of rows) {
    row.hidden = !words.every((w) => row.dataset["find"]!.includes(w));
    if (!row.hidden) shown++;
  }
  for (const group of groups) group.hidden = !group.querySelector("[data-find]:not([hidden])");
  count.textContent = !words.length
    ? `${rows.length} líneas`
    : shown
      ? `${shown} ${shown === 1 ? "línea" : "líneas"}`
      : "Ninguna línea pasa por ahí. Prueba con otra parada o con el nombre de la cooperativa.";
}

input.value = new URLSearchParams(location.search).get("q") ?? "";
input.addEventListener("input", apply);
input.form!.addEventListener("submit", (e) => e.preventDefault());
apply();
