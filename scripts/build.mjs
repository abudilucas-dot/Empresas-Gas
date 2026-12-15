import { readFile, writeFile } from "node:fs/promises";

// Critical fonts are preloaded immediately before their face declarations.
// Each data URL stays adjacent to its duplicate so HTTP compression shares it.
// dist/style.css is the source; rebuilding the generated head is idempotent.
const page = new URL("../dist/index.html", import.meta.url);
const stylesheet = new URL("../dist/style.css", import.meta.url);
let [html, css] = await Promise.all([readFile(page, "utf8"), readFile(stylesheet, "utf8")]);
const fonts = [];
for (const name of ["manrope", "barlow-800"]) {
  const font = await readFile(new URL(`../dist/assets/${name}.woff2`, import.meta.url));
  const source = `data:font/woff2;base64,${font.toString("base64")}`;
  const face = css.match(/@font-face\s*\{[^}]*\}/g)?.find((rule) => rule.includes(`assets/${name}.woff2`));
  if (!face) throw new Error(`Critical font declaration missing: ${name}`);
  fonts.push(`<link rel="preload" as="font" href="${source}" type="font/woff2" crossorigin>\n<style data-critical-font="${name}">${face.replace(/url\([^)]*\)/, () => `url('${source}')`)}</style>`);
  css = css.replace(face, "");
}
html = html.replace(/<link rel="preload" href="assets\/(?:manrope|barlow-800)\.woff2"[^>]*>\s*/g, "");
const inline = `<!-- site-styles:start -->\n${fonts.join("\n")}\n<style id="site-styles">\n${css}\n</style>\n<!-- site-styles:end -->`;
const existing = /<!-- site-styles:start -->[\s\S]*?<!-- site-styles:end -->|<style id="site-styles">[\s\S]*?<\/style>/;
const link = /<link rel="stylesheet" href="style\.css">/;
if (!existing.test(html) && !link.test(html)) throw new Error("Stylesheet insertion point missing");
await writeFile(page, html.replace(existing.test(html) ? existing : link, () => inline));
