import {createServer} from "node:http";
import {readFile} from "node:fs/promises";

// The exercise has three public assets. Resolve these names beside this module
// so a local preview can never serve private attempts from a sibling folder.
const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/src/riemann.js", ["src/riemann.js", "text/javascript"]],
]);

createServer(async (request, response) => {
  const asset = assets.get(request.url.split("?", 1)[0]);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }
  try {
    const bytes = await readFile(new URL(asset[0], import.meta.url));
    response.writeHead(200, {"Content-Type": asset[1] + "; charset=utf-8"}).end(bytes);
  } catch {
    response.writeHead(500).end("Could not read the exercise asset.");
  }
}).listen(8000, "127.0.0.1", () => console.log("Preview at http://127.0.0.1:8000/"));
