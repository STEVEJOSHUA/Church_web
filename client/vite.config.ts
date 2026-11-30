import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

function webManifest(env: Record<string, string>): Plugin {
  const name = env.VITE_APP_NAME || "Church Portal";
  const shortName = env.VITE_APP_SHORT_NAME || name.split(" ").slice(0, 2).join(" ");
  const source = () =>
    JSON.stringify(
      {
        id: "/",
        name,
        short_name: shortName,
        description: `Staff, volunteer and member portal for ${name}.`,
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#152238",
        theme_color: "#152238",
        categories: ["lifestyle", "social", "productivity"],
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [
          { name: "Member sign-in", url: "/user/login", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
          { name: "Volunteer sign-in", url: "/volunteer/login", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
          { name: "Admin sign-in", url: "/admin/login", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
        ],
      },
      null,
      2
    );
  const serve = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use("/manifest.webmanifest", (_req, res) => {
      res.setHeader("Content-Type", "application/manifest+json");
      res.end(source());
    });
  };
  return {
    name: "church-web-manifest",
    configureServer: serve,
    configurePreviewServer: serve,
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "manifest.webmanifest", source: source() });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { VITE_APP_NAME: "Church Portal", ...loadEnv(mode, process.cwd(), "VITE_") };
  process.env.VITE_APP_NAME = env.VITE_APP_NAME;
  return {
    server: {
      host: "::",
      port: 8040,
      strictPort: true,
      hmr: { overlay: false },
    },
    preview: {
      host: "::",
      port: 8040,
      strictPort: true,
    },
    plugins: [react(), webManifest(env), mode === "development" && componentTagger()].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ["react", "react-dom", "react-router-dom"],
            query: ["@tanstack/react-query", "axios"],
            charts: ["recharts"],
            motion: ["framer-motion"],
            xlsx: ["xlsx"],
          },
        },
      },
    },
  };
});
