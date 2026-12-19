// Generated for the RehabVerse-only build. Search engines are kept out until REHABVERSE_INDEXABLE=1 is set at build time.
import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  if (process.env.REHABVERSE_INDEXABLE !== "1") return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/rehabverse/me", "/rehabverse/start", "/rehabverse/login", "/rehabverse/register", "/rehabverse/forgot", "/rehabverse/reset", "/rehabverse/auth"] } };
}
