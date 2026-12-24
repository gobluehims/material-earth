import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id: string) => {
          if (id.includes("/three/")) return "three";
          if (/d3-geo|topojson-client/.test(id)) return "geography";
          if (id.includes("/node_modules/react")) return "react-vendor";
          if (
            (id.includes("/src/data/supply-chains/") ||
              id.includes("/src/data/intel-overlays/")) &&
            id.endsWith(".json")
          ) {
            return "supply-chains-data";
          }
          if (id.includes("/src/data/snapshot.json")) return "snapshot-data";
          return undefined;
        },
      },
    },
  },
});
