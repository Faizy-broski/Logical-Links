// Regenerates the print-ready QR files for the Private Business Introduction.
//   npx tsx scripts/make-intro-qr.ts [https://logicallinks.ca/private-business-introduction]
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { styledQrSvg } from "../src/lib/styled-qr";

const url = process.argv[2] ?? "https://logicallinks.ca/private-business-introduction";
const svg = styledQrSvg(url);
const out = new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

writeFileSync(`${out}private-business-introduction-qr.svg`, svg);
sharp(Buffer.from(svg), { density: 600 })
  .resize(1200, 1200)
  .png()
  .toFile(`${out}private-business-introduction-qr.png`)
  .then(() => console.log("written for", url));
