import { readFile, writeFile } from "node:fs/promises";

// Inline the small stylesheet to avoid a blocking round trip on mobile networks.
// dist/style.css remains the stylesheet source; this build is idempotent.
const page = new URL("../dist/index.html", import.meta.url);
const stylesheet = new URL("../dist/style.css", import.meta.url);
const [html, css] = await Promise.all([readFile(page, "utf8"), readFile(stylesheet, "utf8")]);
const inline = `<style id="site-styles">\n${css}\n</style>`;
const existing = /<style id="site-styles">[\s\S]*?<\/style>/;
const link = /<link rel="stylesheet" href="style\.css">/;
if (!existing.test(html) && !link.test(html)) throw new Error("Stylesheet insertion point missing");
await writeFile(page, html.replace(existing.test(html) ? existing : link, () => inline));
