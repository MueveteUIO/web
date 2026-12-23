/** Shows the prices from the point the rider chooses. */
const from = document.querySelector<HTMLSelectElement>("#subes");
const prices = document.querySelector<HTMLTableElement>("#tramos");

if (from && prices) {
  const show = () => {
    [...prices.tBodies].forEach((body, i) => (body.hidden = i !== from.selectedIndex));
  };
  from.addEventListener("change", show);
  // Going back, the browser restores the choice on its own.
  addEventListener("pageshow", show);
}
