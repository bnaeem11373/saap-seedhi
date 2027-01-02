// GitHub Pages serves the repository root, so copy the finished build there.
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("..", import.meta.url))
const page = readFileSync(`${root}dist/index.vite.html`, "utf8")
if (!/assets\/pages-[^"']+\.js/.test(page)) throw new Error("The build has no assets/pages-*.js, so phones would not see the update.")

rmSync(`${root}assets`, { recursive: true, force: true })
cpSync(`${root}dist/assets`, `${root}assets`, { recursive: true })
writeFileSync(`${root}index.html`, page)
writeFileSync(`${root}404.html`, page)
for (const file of ["privacy.html", "terms.html", "support.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "icon-round-512.png", "favicon.svg"]) cpSync(`${root}dist/${file}`, `${root}${file}`)
console.log("Copied the build to index.html, 404.html, assets/, the icons, and the privacy, terms and support pages")
