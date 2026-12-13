import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const serverDirectory = fileURLToPath(new URL("./server", import.meta.url));

export default defineConfig(() => {
  const backendPort = loadEnv("development", serverDirectory, "PORT").PORT || "5000";
  const proxy = {
    "/api/github": {
      target: `http://127.0.0.1:${backendPort}`,
      configure(server) {
        server.on("error", (_error, _request, response) => {
          if (response.headersSent || response.writableEnded) return;
          response.writeHead(502, { "Content-Type": "application/json" });
          response.end(JSON.stringify({
            message: `The GitHub backend is unavailable on port ${backendPort}. Start it with npm run dev:backend.`,
          }));
        });
      },
    },
  };

  return {
    plugins: [react()],
    server: { port: 5173, strictPort: true, proxy },
    preview: { port: 4173, strictPort: true, proxy },
  };
});
