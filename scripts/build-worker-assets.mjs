import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "dist");
const publicExtensions = new Set([".html", ".css", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".gif", ".woff", ".woff2"]);
const publicFiles = new Set(["_headers", "robots.txt", "sitemap.xml"]);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isFile() || (!publicExtensions.has(extname(entry.name).toLowerCase()) && !publicFiles.has(entry.name))) continue;
  await cp(join(root, entry.name), join(output, entry.name));
}

for (const directory of ["script", "tolk"]) {
  await cp(join(root, directory), join(output, directory), { recursive: true });
}
