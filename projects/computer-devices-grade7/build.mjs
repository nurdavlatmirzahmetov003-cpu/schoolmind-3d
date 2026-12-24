import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const assets = {
  "/app.js": ["text/javascript", read("web/lesson.js") + "\n" + read("web/app.js")],
  "/style.css": ["text/css", read("web/style.css")],
};
mkdirSync("dist/server", {recursive:true});
mkdirSync("dist/.openai", {recursive:true});
copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
writeFileSync("dist/server/index.js",
  read("web/lesson.js") + "\n" +
  "const assets = " + JSON.stringify(assets) + ";\n" +
  "const page = " + JSON.stringify(read("web/index.html")) + ";\n" +
  read("worker.mjs"));
