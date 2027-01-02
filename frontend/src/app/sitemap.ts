import type { MetadataRoute } from "next";

import { ABOUT_PATH, ENDPOINTS, SITE, siteUrl } from "@/lib/seo/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const url = siteUrl();
  const lastModified = new Date(SITE.updated);
  return [
    { url, lastModified, changeFrequency: "monthly", priority: 0.8, images: [`${url}/opengraph-image.png`] },
    { url: `${url}${ABOUT_PATH}`, lastModified, changeFrequency: "monthly", priority: 1, images: [`${url}/opengraph-image.png`] },
    { url: `${url}${ENDPOINTS.llms}`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${url}${ENDPOINTS.llmsFull}`, lastModified, changeFrequency: "monthly", priority: 0.5 },
  ];
}
