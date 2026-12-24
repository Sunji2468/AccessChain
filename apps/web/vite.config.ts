import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Public agent artifacts must be readable by other origins (spec 3.3, 3.4).
const corsPaths = /^\/(agent-manifest\.json|links\.json|agent-mcp\.json|[a-z0-9_]+\.network\.json|\.well-known\/.*)$/;

export default defineConfig({
  plugins: [
    react(),
    {
      name: "accesschain-agent-cors",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url && corsPaths.test(req.url.split("?")[0] ?? "")) {
            res.setHeader("Access-Control-Allow-Origin", "*");
          }
          next();
        });
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
  test: { environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], passWithNoTests: true },
});
