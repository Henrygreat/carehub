import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  // Public SEO and marketing content live canonically on https://myencare.com
  return {
    rules: [
      {
        userAgent: "*",
        disallow: "/",
      },
    ],
  };
}
