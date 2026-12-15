import { readFile, writeFile } from "node:fs/promises";

// Ship critical styles and the two small fonts together, avoiding extra mobile
// round trips and a second text layout when a web font finishes loading.
// dist/style.css remains the stylesheet source; this build is idempotent.
const page = new URL("../dist/index.html", import.meta.url);
const stylesheet = new URL("../dist/style.css", import.meta.url);
let [html, css] = await Promise.all([readFile(page, "utf8"), readFile(stylesheet, "utf8")]);
for (const name of ["manrope", "barlow-800"]) {
  const font = await readFile(new URL(`../dist/assets/${name}.woff2`, import.meta.url));
  css = css.replace(`url('assets/${name}.woff2')`, `url('data:font/woff2;base64,${font.toString("base64")}')`);
}
html = html.replace(/<link rel="preload" href="assets\/(?:manrope|barlow-800)\.woff2"[^>]*>\s*/g, "");
const inline = `<style id="site-styles">\n${css}\n</style>`;
const existing = /<style id="site-styles">[\s\S]*?<\/style>/;
const link = /<link rel="stylesheet" href="style\.css">/;
if (!existing.test(html) && !link.test(html)) throw new Error("Stylesheet insertion point missing");
await writeFile(page, html.replace(existing.test(html) ? existing : link, () => inline));
