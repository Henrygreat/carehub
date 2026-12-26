import { brand } from "@/lib/brand";

const FALLBACK_APP_URL = "https://app.myencare.com";

export const MARKETING_SITE_URL = "https://myencare.com";

export function getSiteUrl(): string {
  const raw = process.env.APP_URL || process.env.NEXTAUTH_URL || FALLBACK_APP_URL;
  try {
    const parsed = new URL(raw);
    return parsed.origin;
  } catch {
    return FALLBACK_APP_URL;
  }
}

export const SEO_DEFAULTS = {
  siteName: brand.name,
  defaultTitle: "EnCare Workspace",
  shortDescription:
    "Sign in to your EnCare UK domiciliary care workspace for rostering, digital eMAR, live GPS call monitoring, and CQC compliance.",
};
