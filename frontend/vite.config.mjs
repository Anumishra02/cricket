import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
export default {
  plugins: [tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  server: {
    proxy: Object.fromEntries(
      ["/infer", "/matches", "/season", "/docs", "/openapi.json"].map(
        (path) => [path, "http://localhost:7860"],
      ),
    ),
  },
};
