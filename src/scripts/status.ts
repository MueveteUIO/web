/** Is it running? Only shown when the site has an API that answers. */
interface Status {
  status: "pasando" | "sin_noticias" | "posible_corte" | "fuera_de_horario";
  last_seen: string | null;
  witnesses: number;
}
const box = document.querySelector<HTMLElement>("#estado");

async function show(box: HTMLElement) {
  const answer = await fetch(`/v1/lines/status?id=${box.dataset["line"]}`, {
    signal: AbortSignal.timeout(4000),
  });
  if (!answer.ok) return;
  const [now] = (await answer.json()) as Status[];
  if (!now || now.status === "sin_noticias") return;
  const minutes = now.last_seen
    ? Math.round((Date.now() - Date.parse(now.last_seen)) / 60_000)
    : null;
  box.textContent = {
    pasando: `Está pasando. Visto hace ${minutes} min.`,
    posible_corte: `Parece que no está pasando: ${now.witnesses} personas la esperan y no llega.`,
    fuera_de_horario: "Ya no pasa a esta hora.",
  }[now.status];
  box.dataset["status"] = now.status;
  box.hidden = false;
}
// Without an answer the page is still complete.
if (box) show(box).catch(() => {});
