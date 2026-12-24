import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

/* Every page worth finding. New case studies and archive projects add themselves. */
export const GET: APIRoute = async ({ site }) => {
  const cases = await getCollection("cases");
  const work = await getCollection("work");
  const paths = ["/", "/resume/", ...cases.map((c) => `/work/${c.id}/`), ...work.map((w) => `/work/${w.slug}/`)];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } },
  );
};
