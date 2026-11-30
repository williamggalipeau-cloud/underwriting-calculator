// 1.2.1 (the phone pass, mockup E): a table wider than its box scrolls inside
// the box, and the box says how many columns are off the screen to the right
// ("Swipe for 10 more columns →", drawn by app/globals.css from the
// data-more-cols attribute this sets). Counted from the header row; cleared
// when the table fits or has been scrolled to its end.

// How many of the header cells end to the right of what the box shows.
export function columnsOffScreen(cellRights, boxRight) {
  return cellRights.filter((r) => r > boxRight + 4).length;
}

function measure(box) {
  const table = box.querySelector(":scope > table");
  if (!table) return;
  const fits = box.scrollWidth <= box.clientWidth + 4;
  const row = table.tHead?.rows?.[table.tHead.rows.length - 1] ?? table.rows?.[0];
  const n = fits || !row ? 0 : columnsOffScreen([...row.cells].map((c) => c.getBoundingClientRect().right), box.getBoundingClientRect().right);
  if (n > 0) { box.setAttribute("data-more-cols", String(n)); box.setAttribute("data-more-word", n === 1 ? "column" : "columns"); }
  else { box.removeAttribute("data-more-cols"); box.removeAttribute("data-more-word"); }
}

// Watches a root element and keeps the hint on every scroll box in it up to
// date. Returns a function that stops watching.
export function watchTableHints(root) {
  if (!root || typeof window === "undefined") return () => {};
  let timer = null;
  const all = () => { for (const box of root.querySelectorAll(".overflow-x-auto")) measure(box); };
  const soon = () => { clearTimeout(timer); timer = setTimeout(all, 120); };
  const onScroll = (e) => { if (e.target?.classList?.contains("overflow-x-auto")) measure(e.target); };
  const mo = new MutationObserver(soon);
  mo.observe(root, { childList: true, subtree: true });
  root.addEventListener("scroll", onScroll, true);
  root.addEventListener("click", soon, true);
  window.addEventListener("resize", soon);
  soon();
  return () => { clearTimeout(timer); mo.disconnect(); root.removeEventListener("scroll", onScroll, true); root.removeEventListener("click", soon, true); window.removeEventListener("resize", soon); };
}
