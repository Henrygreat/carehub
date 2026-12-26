import type { MetadataRoute } from "next";
import { SEO_DEFAULTS } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SEO_DEFAULTS.defaultTitle,
    short_name: SEO_DEFAULTS.siteName,
    description: SEO_DEFAULTS.shortDescription,
    start_url: "/",
    display: "standalone",
    background_color: "#F4F7F6",
    theme_color: "#237E78",
    lang: "en-GB",
    categories: ["medical", "healthcare", "business", "productivity"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
