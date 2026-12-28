import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 4273,
    proxy: {
      "/api": "http://localhost:4274",
      "/socket.io": { target: "http://localhost:4274", ws: true }
    }
  },
  build: { outDir: "dist" }
});
