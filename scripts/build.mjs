import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";

const resources = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/logo.svg": ["logo.svg", "image/svg+xml"],
};
for (const file of await readdir(new URL("../public/demo-assets/", import.meta.url))) {
  if (file.endsWith(".webp")) resources["/demo-assets/"+file] = ["demo-assets/"+file,"image/webp"];
}
const search = await readFile(new URL("../shared/catalog-search.js", import.meta.url), "utf8");
const assets = {};
for (const [path, [name, type]] of Object.entries(resources)) {
  let content = await readFile(new URL("../public/" + name, import.meta.url));
  if (name==="app.js") {
    const marketplace = await readFile(new URL("../public/marketplace.js", import.meta.url));
    content = Buffer.concat([Buffer.from(search+"\n"),content,Buffer.from("\n"),marketplace]);
  }
  assets[path] = { type, base64: content.toString("base64") };
}
await mkdir(new URL("../dist/server", import.meta.url), { recursive: true });
const source = await readFile(new URL("../worker/index.js", import.meta.url), "utf8");
const marketplace = await readFile(new URL("../worker/marketplace.js", import.meta.url), "utf8");
await writeFile(new URL("../dist/server/index.js", import.meta.url),
  "const assets = " + JSON.stringify(assets) + ";\n" + search + "\n" + source + "\n" + marketplace);
