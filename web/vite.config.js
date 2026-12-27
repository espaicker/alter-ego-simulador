import { defineConfig } from "vite";

const api = "http://localhost:3001";

export default defineConfig({
  root: import.meta.dirname,
  publicDir: "../public",
  build: { outDir: "dist", emptyOutDir: true, copyPublicDir: false },
  server: {
    host: true,
    proxy: { "/partidas": api, "/decks": api, "/cartas": api, "/salas": api, "/revisoes": api, "/ws": { target: api, ws: true } },
  },
});
