import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  // Relative asset URLs: the packaged app loads index.html from a file:// path.
  base: "./",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./shared"),
      "@electron": path.resolve(__dirname, "./electron"),
    },
  },
  build: {
    // Own folder: emptying all of dist would delete the compiled Electron code built before it.
    outDir: "dist/renderer",
    emptyOutDir: true,
    // React PDF must get the logo without fetching a file:// URL in the installed app.
    assetsInlineLimit: (file) => path.basename(file) === "modern-tailors-invoice-logo.jpg" ? true : undefined,
    sourcemap: true,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
