import QRCode from "qrcode";

// A branded QR code: round dots, rounded finder squares and a centre badge.
// It encodes a plain https:// address, so any phone's built-in camera app opens
// it directly (no separate QR-scanner app is needed). Error correction is level H
// so the centre badge never affects scanning.
//
// Pure string output (no DOM), so the same code runs in the browser and in the
// Node script that produces the print-ready PNG/SVG files.

const DARK = "#283946";
const GOLD = "#E3B35C";
const QUIET = 4; // blank border, in modules (the QR standard)

export function styledQrSvg(text: string, opts: { dark?: string } = {}): string {
  const dark = opts.dark ?? DARK;
  const qr = QRCode.create(text, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const data = qr.modules.data;
  const total = n + QUIET * 2;
  const logo = n >= 45 ? 9 : 7; // centre badge size in modules (<5% of the code)
  const lo = Math.floor((n - logo) / 2);

  const inFinder = (r: number, c: number) => (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8);
  const inLogo = (r: number, c: number) => r >= lo - 1 && r <= lo + logo && c >= lo - 1 && c <= lo + logo;

  let dots = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!data[r * n + c] || inFinder(r, c) || inLogo(r, c)) continue;
      dots += `<circle cx="${c + QUIET + 0.5}" cy="${r + QUIET + 0.5}" r="0.5"/>`;
    }
  }

  const finder = (r: number, c: number) => {
    const x = c + QUIET, y = r + QUIET;
    return (
      `<path fill-rule="evenodd" d="M${x + 2} ${y}h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z` +
      `M${x + 2.2} ${y + 1}h2.6a1.2 1.2 0 0 1 1.2 1.2v2.6a1.2 1.2 0 0 1-1.2 1.2h-2.6a1.2 1.2 0 0 1-1.2-1.2v-2.6a1.2 1.2 0 0 1 1.2-1.2z"/>` +
      `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.9"/>`
    );
  };

  const cx = total / 2;
  const half = logo / 2;
  const badge =
    `<circle cx="${cx}" cy="${cx}" r="${half + 0.2}" fill="#fff"/>` +
    `<circle cx="${cx}" cy="${cx}" r="${half - 0.55}" fill="${dark}"/>` +
    `<g transform="translate(${cx} ${cx}) rotate(-45)" fill="none" stroke="${GOLD}" stroke-width="0.42" stroke-linecap="round">` +
    `<rect x="-2.1" y="-0.8" width="2.9" height="1.6" rx="0.8"/>` +
    `<rect x="-0.8" y="-0.8" width="2.9" height="1.6" rx="0.8"/></g>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision">` +
    `<rect width="${total}" height="${total}" fill="#fff"/>` +
    `<g fill="${dark}">${dots}${finder(0, 0)}${finder(0, n - 7)}${finder(n - 7, 0)}</g>` +
    badge +
    `</svg>`
  );
}

/** Rasterise the SVG to a PNG data URL in the browser (for the admin download button). */
export async function styledQrPng(text: string, px = 1024): Promise<string> {
  const svg = styledQrSvg(text);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.width = px;
    img.height = px;
    await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error("QR render failed")); img.src = url; });
    const canvas = document.createElement("canvas");
    canvas.width = px;
    canvas.height = px;
    canvas.getContext("2d")!.drawImage(img, 0, 0, px, px);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}
