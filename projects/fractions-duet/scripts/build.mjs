import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const types = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8", webp: "image/webp", woff2: "font/woff2"
};
const allowedAssets = /^(?:esep-0[1-6]\.webp|robot-(?:boy|girl)\.webp|scene-duet\.webp|inter-.+\.woff2)$/;
const assets = (await readdir("dist/assets")).filter(name => allowedAssets.test(name)).map(name => "assets/" + name);
const files = Object.fromEntries(await Promise.all([...assets, "index.html", "game.js", "game.css"].map(async filename => {
  const content = await readFile("dist/" + filename);
  return ["/" + filename, [types[filename.split(".").pop()], content.toString("base64")]];
})));
const qr = await readFile("node_modules/qrcode-generator/dist/qrcode.js");
files["/qr.js"] = [types.js, qr.toString("base64")];
const worker = await readFile("worker/index.mjs", "utf8");
await mkdir("dist/server", { recursive: true });
await writeFile("dist/server/index.js", "const staticFiles = " + JSON.stringify(files) + ";\n" + worker);
