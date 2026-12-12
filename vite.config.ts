import { defineConfig } from "vite";

//───────────────────────────────────────
// Function/feature: Keep Vite from watching locked native build artifacts
//───────────────────────────────────────
export default defineConfig({
  server: {
    watch: {
      ignored: ["**/src-tauri/target/**"],
    },
  },
});
