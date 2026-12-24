import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { appShell } from "./pwaBuild.js";

test("an offline shared link includes app.html and static imports but leaves the 3D engine on demand", async t => {
  const dir = await mkdtemp(join(tmpdir(), "naeriljari-shell-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "icons"));
  await mkdir(join(dir, "assets"));
  const files = [
    "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
    "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
    "assets/app.js", "assets/react.js", "assets/demo.css",
  ];
  await Promise.all(files.map(file => writeFile(join(dir, file), file)));
  const plugin = appShell();
  plugin.configResolved({ base: "/elevatorfinder/" });
  await plugin.writeBundle({ dir }, {
    "assets/app.js": { type:"chunk", fileName:"assets/app.js", isEntry:true, imports:["assets/react.js"], dynamicImports:["assets/viewer.js"] },
    "assets/react.js": { type:"chunk", fileName:"assets/react.js", imports:[] },
    "assets/viewer.js": { type:"chunk", fileName:"assets/viewer.js", imports:["assets/three-core.js"] },
    "assets/three-core.js": { type:"chunk", fileName:"assets/three-core.js", imports:[] },
    "assets/demo.css": { type:"asset", fileName:"assets/demo.css" },
  });
  const worker = await readFile(join(dir, "sw.js"), "utf8");
  assert.equal(await readFile(join(dir, "app.html"), "utf8"), "index.html");
  const paths = JSON.parse(worker.match(/const SHELL_PATHS = (.+);/u)[1]);
  assert.deepEqual(paths, [...files, "app.html"].sort().map(file => "/elevatorfinder/" + file));
});
