import { defineConfig } from "vite";

export default defineConfig(() => {
  throw new Error(
    "Build consumer scenarios with node build-scenarios.mjs. Each scenario is an independent production build.",
  );
});
