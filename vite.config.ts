import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

/** The root index.html is the published page, so the dev server has to be pointed at the source one. */
function sourcePage(): Plugin {
  return {
    name: "source-page",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [path, query] = (req.url ?? "").split("?")
        if (path === "/saap-seedhi/" || path === "/saap-seedhi/index.html") {
          req.url = `/saap-seedhi/index.vite.html${query ? `?${query}` : ""}`
        }
        next()
      })
    },
  }
}

export default defineConfig({
  base: "/saap-seedhi/",
  plugins: [sourcePage(), react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    // The running app looks for "assets/pages-*.js" to notice a new version, so this name has to stay.
    rolldownOptions: { input: { pages: "index.vite.html" } },
  },
})
