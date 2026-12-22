import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// The public address, for canonical links and the sitemap. Until there is a
// domain the site is built without them.
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
  integrations: site ? [sitemap()] : [],
  trailingSlash: "always",
  // Everything in files: the Content-Security-Policy allows nothing inline.
  build: { inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
});
