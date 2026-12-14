import { defineConfig } from "astro/config";

// SITE_URL / BASE_PATH are set by the GitHub Actions deploy workflow.
export default defineConfig({
  site: process.env.SITE_URL || "http://localhost:4321",
  base: process.env.BASE_PATH || "/",
  trailingSlash: "ignore",
});
