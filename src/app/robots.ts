import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/apply", "/privacy", "/terms", "/login"],
        disallow: [
          "/api/",
          "/dashboard",
          "/rota",
          "/monitoring",
          "/clients",
          "/visits",
          "/shifts",
          "/staff",
          "/care-plans",
          "/medications",
          "/incidents",
          "/reports",
          "/notifications",
          "/settings",
          "/onboarding",
          "/platform-admin",
          "/invite",
          "/organisation-invite",
          "/reset-password",
          "/forgot-password",
          "/dev",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
