import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel/static";

export default defineConfig({
  // www is where Vercel serves the site; the bare domain redirects to it.
  // Canonical links must name the address that answers, not the redirect.
  site: "https://www.hassank.space",
  output: "static",
  adapter: vercel(),
  server: { port: 4321 },
});
