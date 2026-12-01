// 1.2.16 (user, 12/1: "We also need a better logo", and on the four sketches,
// "go with B"): the Baywise mark. The letter B, its two openings drawn as
// roll-up bay doors. One drawing, used by the top bar, the sign-in screen, the
// browser-tab icon (app/icon.svg is written from it) and the header of every
// PDF (lib/pdfHeader.js). 48 by 48 units. ONE icon, in these two colours, on
// white (user, 12/1: "I want the icon from the IC memo to be consistent
// throughout the app. I'm going to copyright it."). Never recoloured: on a
// dark background it sits on a white tile.
export const LOGO_VIEWBOX = "0 0 48 48";
export const LOGO_INK = "#0F2A43";
export const LOGO_BLUE = "#1D4ED8";
// The B: one stroke, round joins.
export const LOGO_B_PATH = "M14 9 V39 H27.5 a8 8 0 0 0 0 -16 H14 M25.5 23 a7 7 0 0 0 0 -14 H14";
export const LOGO_B_WIDTH = 5;
// The door slats inside each opening: [x1, x2, y].
export const LOGO_SLATS = [[17, 26, 15.2], [17, 26, 17.8], [17, 28, 29.8], [17, 28, 33.2]];
export const LOGO_SLAT_WIDTH = 1.4;

// The mark as an SVG document, for files and for pictures drawn onto a PDF.
export function logoSvg({ ink = LOGO_INK, accent = LOGO_BLUE, tile = null, size = 48 } = {}) {
  const bg = tile ? `<rect width="48" height="48" rx="10" fill="${tile}"/>` : "";
  const slats = LOGO_SLATS.map(([a, b, y]) => `<line x1="${a}" x2="${b}" y1="${y}" y2="${y}" stroke="${accent}" stroke-width="${LOGO_SLAT_WIDTH}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${LOGO_VIEWBOX}">${bg}<path d="${LOGO_B_PATH}" fill="none" stroke="${ink}" stroke-width="${LOGO_B_WIDTH}" stroke-linejoin="round" stroke-linecap="round"/>${slats}</svg>`;
}
export const TAGLINE = "CRE Intelligence and Analytics"; // user, 12/1: the subtitle under Baywise ("Analysis" until 1.2.22)
// What the PDFs' pictures (lib/logoData.js) were written from: if the drawing changes, they are written again.
export const logoSignature = () => [LOGO_VIEWBOX, LOGO_INK, LOGO_BLUE, LOGO_B_PATH, LOGO_B_WIDTH, JSON.stringify(LOGO_SLATS), LOGO_SLAT_WIDTH].join("|");
