import { defineConfig } from "vite";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";

// Two entry pages on one Vite project:
//   index.html — the controlled demo application (the fixture Playwright drives)
//   app.html   — the TwinTrace workspace (authentication, projects, experiments)
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
<<<<<<< HEAD
      "/api": {
        target: "http://127.0.0.1:4000",
        changeOrigin: false
      }
    }
  },
  build: {
    rollupOptions: {
      input: {
        demo: resolve(__dirname, "index.html"),
        app: resolve(__dirname, "app.html")
      }
    }
=======
      "/api": { target: "http://127.0.0.1:4000", changeOrigin: false },
      "/fixture": { target: "http://127.0.0.1:4000", changeOrigin: false }
    }
  },
  build: {
    outDir: "dist",
    sourcemap: false
>>>>>>> 7c8502a8dfb67884cca04402c4c1db3edc68b3bd
  }
});
