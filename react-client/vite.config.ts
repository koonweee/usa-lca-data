import path from "path";
import { readFile } from "node:fs/promises";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "tailwindcss";
export default defineConfig({
  appType: "mpa",
  plugins: [
    react(),
    {
      name: "public-pages",
      configureServer(server) {
        if (server.config.server.middlewareMode) return;
        // Use the same routes in development without requiring a production build.
        let cached: Map<string, string> | undefined;
        let expires = 0;
        server.watcher.on("change", () => {
          cached = undefined;
        });
        server.middlewares.use(async (req, res, next) => {
          const route = req.url?.split("?")[0];
          if (
            !route ||
            !/^\/(?:how|sitemap\.xml|employers\/[a-z0-9-]+)?$/.test(route)
          )
            return next();
          try {
            if (!cached || Date.now() > expires) {
              const endpoint =
                server.config.env.VITE_EXPLORER_URL ||
                "http://localhost:4000/explorer/v1.json";
              const response = await fetch(endpoint, {
                signal: AbortSignal.timeout(5000),
              });
              if (!response.ok) throw Error("Explorer HTTP " + response.status);
              const { pages } = await server.ssrLoadModule(
                "/src/pages-server.tsx",
              );
              const { renderPages } = await server.ssrLoadModule(
                "/scripts/render.mjs",
              );
              const home = await readFile("index.html", "utf8");
              const guide = await readFile("how/index.html", "utf8");
              cached = renderPages(pages(await response.json()), home, guide);
              expires = Date.now() + 60000;
            }
            const html = cached?.get(route);
            if (!html) return next();
            if (route === "/sitemap.xml") {
              res.setHeader("Content-Type", "application/xml");
              return res.end(html);
            }
            const content = route.startsWith("/employers/")
              ? html.replace(
                  "</head>",
                  '<link rel="stylesheet" href="/src/index.css"></head>',
                )
              : html;
            res.setHeader("Content-Type", "text/html");
            res.end(await server.transformIndexHtml(route, content));
          } catch (error) {
            server.config.logger.warn(
              "Prerender unavailable: " + String(error),
            );
            if (route === "/how") req.url = "/how/index.html";
            next();
          }
        });
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url?.split("?")[0] === "/how") {
            req.url = req.url.replace("/how", "/how/index.html");
          }
          next();
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        jobs: path.resolve(__dirname, "index.html"),
        how: path.resolve(__dirname, "how/index.html"),
      },
    },
  },
  css: {
    postcss: {
      plugins: [tailwindcss()],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  preview: {
    port: 80,
    strictPort: true,
  },
  server: {
    port: 3000,
    strictPort: true,
    host: true,
    origin: "http://0.0.0.0:3000",
  },
});
