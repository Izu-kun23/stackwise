/** Vocabulary that connects requirements to technologies. Every tag used in the knowledge base must be listed here. */
export const NEED_TAGS = [
  "content-site", "seo", "interactive-app", "static", "cross-platform-mobile", "shared-code", "native-mobile", "offline",
  "relational", "transactions", "document-data", "realtime", "business-logic", "low-ops", "quick-start",
  "simple-server", "bundled-backend", "roles", "tenancy", "enterprise-auth", "uploads", "image-delivery",
  "large-files", "africa", "europe-us", "recurring-billing", "payouts", "ai", "background-jobs", "scale",
  "compliance", "api", "video-calls", "editors", "india", "admin", "self-host", "full-text", "product-usage", "maps", "forms", "bulk-messaging", "team",
] as const;
export type NeedTag = (typeof NEED_TAGS)[number];
