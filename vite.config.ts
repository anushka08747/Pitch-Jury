import { defineConfig, type PluginOption } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import path from "path";

// https://vite.dev/config/
export default defineConfig(async ({ command }) => {
  const plugins: PluginOption[] = [
    react(),
    svgr({
      svgrOptions: {
        icon: true,
        exportType: "named",
        namedExport: "ReactComponent",
      },
    }),
  ];

  // Miaoda's dev tooling is only useful in the local/Miaoda dev server.
  // Keep it out of production builds (e.g. Vercel) so the build does not
  // depend on it.
  if (command === "serve") {
    try {
      const { miaodaDevPlugin } = await import("miaoda-sc-plugin");
      plugins.splice(1, 0, miaodaDevPlugin());
    } catch {
      // plugin not installed; dev server runs without it
    }
  }

  return {
    plugins,
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
