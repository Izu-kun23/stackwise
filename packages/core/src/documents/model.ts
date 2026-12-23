import type { Feature, Requirements } from "../schema";

export interface Entity { name: string; purpose: string; fields: [name: string, type: string, note?: string][] }
export interface Relation { from: string; to: string; kind: "one-to-many" | "one-to-one"; label: string }
export interface Endpoint { method: string; path: string; purpose: string; access: string }

const id: [string, string] = ["id", "uuid"];
const created: [string, string] = ["created_at", "timestamp"];
const user = (n = "user_id", note?: string): [string, string, string?] => [n, "uuid", note ?? "references users"];

/** A starting data model and API derived from the features. */
export function dataModel(r: Requirements): { entities: Entity[]; relations: Relation[]; endpoints: Endpoint[] } {
  const has = (...f: Feature[]) => f.some((x) => r.features.includes(x));
  const E: Entity[] = [], R: Relation[] = [], A: Endpoint[] = [];
  const entity = (name: string, purpose: string, ...fields: Entity["fields"]) => E.push({ name, purpose, fields: [id, ...fields, created] });
  const rel = (from: string, to: string, label: string, kind: Relation["kind"] = "one-to-many") => R.push({ from, to, kind, label });
  const api = (method: string, path: string, purpose: string, access: string) => A.push({ method, path, purpose, access });
  const vendor = r.projectType === "marketplace";
  const tenant: Entity["fields"] = has("tenancy") ? [["organisation_id", "uuid", "references organisations; part of every query"]] : [];
  const seller = vendor ? "Seller (own items)" : "Administrator";

  if (has("auth")) {
    entity("users", "One row for each person", ["email", "text", "unique"], ["name", "text"], ...(has("sms") ? [["phone", "text", "unique, optional"] as [string, string, string]] : []), ...(has("roles") && !has("tenancy") ? [["role", "text", r.roles.map((x) => x.toLowerCase()).join(", ")] as [string, string, string]] : []), ["status", "text", "active, suspended"]);
    api("GET", "/me", "Current person and permissions", "Signed in"); api("PATCH", "/me", "Update own profile", "Signed in"); api("DELETE", "/me", "Delete own account", "Signed in");
  }
  if (has("tenancy")) {
    entity("organisations", "A customer company", ["name", "text"], ["slug", "text", "unique"], ["plan", "text"]);
    entity("memberships", "Who belongs to which organisation", ["organisation_id", "uuid", "references organisations"], user(), ["role", "text", "owner, admin, member"]);
    rel("organisations", "memberships", "has"); rel("users", "memberships", "holds");
    api("POST", "/organisations", "Create an organisation", "Signed in"); api("POST", "/organisations/:id/invitations", "Invite a colleague", "Owner, admin");
  }
  if (vendor) {
    entity("sellers", "Shop details and approval state", user(), ["shop_name", "text"], ["payout_account", "text", "provider reference, never raw bank details"], ["status", "text", "pending, approved, suspended"]);
    rel("users", "sellers", "runs", "one-to-one");
    api("POST", "/sellers", "Apply to sell", "Signed in"); api("PATCH", "/sellers/:id/status", "Approve or suspend", "Administrator");
  }
  if (has("catalog")) {
    entity("products", "Items on offer", ...(vendor ? [["seller_id", "uuid", "references sellers"] as [string, string, string]] : []), ...tenant, ["title", "text"], ["description", "text"], ["price_minor", "bigint", "smallest currency unit, never a decimal"], ["currency", "char(3)"], ["stock", "integer", "cannot go below zero"], ["status", "text", "draft, live, hidden"]);
    entity("product_images", "Photos in order", ["product_id", "uuid", "references products"], ["file_key", "text"], ["position", "integer"]);
    if (vendor) rel("sellers", "products", "lists"); rel("products", "product_images", "shows");
    api("GET", "/products", "List with search, filters and pages", "Everyone"); api("GET", "/products/:id", "One item", "Everyone"); api("POST", "/products", "Add an item", seller); api("PATCH", "/products/:id", "Edit an item", seller);
  }
  if (has("orders")) {
    entity("orders", "One purchase", ["customer_id", "uuid", "references users"], ...(vendor ? [["seller_id", "uuid", "references sellers"] as [string, string, string]] : []), ...tenant, ["status", "text", "pending, paid, shipped, delivered, cancelled, refunded"], ["total_minor", "bigint"], ["currency", "char(3)"]);
    entity("order_items", "Lines on an order", ["order_id", "uuid", "references orders"], ...(has("catalog") ? [["product_id", "uuid", "references products"] as [string, string, string]] : []), ["title", "text", "copied at purchase"], ["quantity", "integer"], ["unit_price_minor", "bigint", "copied at purchase"]);
    if (has("auth")) rel("users", "orders", "places"); if (vendor) rel("sellers", "orders", "fulfils"); rel("orders", "order_items", "contains"); if (has("catalog")) rel("products", "order_items", "appears in");
    api("POST", "/orders", "Place an order; price and stock are checked here", "Customer"); api("GET", "/orders", "Own orders", "Signed in"); api("GET", "/orders/:id", "One order", "Buyer, seller, administrator"); api("PATCH", "/orders/:id/status", "Move an order forward", seller);
  }
  if (has("tracking")) {
    const parent = has("orders") ? "orders" : "shipments";
    if (!has("orders")) { entity("shipments", "Something being delivered", user("customer_id"), ["address", "text"], ["status", "text"]); if (has("auth")) rel("users", "shipments", "receives"); }
    entity("delivery_events", "Every change of status, never edited", [parent === "orders" ? "order_id" : "shipment_id", "uuid", `references ${parent}`], ["status", "text"], ["note", "text"]);
    rel(parent, "delivery_events", "is tracked by"); api("GET", `/${parent}/:id/events`, "Delivery timeline", "People on the order");
  }
  if (has("booking")) {
    entity("resources", "What can be booked: a person, room or item", ["name", "text"], ...tenant, ["timezone", "text"]);
    entity("availability", "Open times", ["resource_id", "uuid", "references resources"], ["starts_at", "timestamptz"], ["ends_at", "timestamptz"]);
    entity("bookings", "A reserved time", ["resource_id", "uuid", "references resources"], user("customer_id"), ["starts_at", "timestamptz"], ["ends_at", "timestamptz", "a constraint prevents overlaps"], ["status", "text", "held, confirmed, cancelled, completed"]);
    rel("resources", "availability", "opens"); rel("resources", "bookings", "is reserved by"); if (has("auth")) rel("users", "bookings", "makes");
    api("GET", "/resources/:id/availability", "Free times in a date range", "Everyone"); api("POST", "/bookings", "Reserve a time", "Signed in"); api("DELETE", "/bookings/:id", "Cancel", "Owner, staff");
  }
  if (has("payments", "subscriptions")) {
    const parent = has("orders") ? "orders" : has("booking") ? "bookings" : "users";
    entity("payments", "Each attempt to pay", [parent === "orders" ? "order_id" : parent === "bookings" ? "booking_id" : "user_id", "uuid", `references ${parent}`], ["provider_reference", "text", "unique, so a repeated webhook changes nothing"], ["amount_minor", "bigint"], ["currency", "char(3)"], ["status", "text", "pending, succeeded, failed, refunded"]);
    if (parent !== "users" || has("auth")) rel(parent, "payments", "is paid by");
    api("POST", "/payments", "Start a payment", "Signed in"); api("POST", "/webhooks/payments", "Provider confirms the result", "Provider (signature checked)");
  }
  if (has("payouts") && vendor) { entity("payouts", "Money sent to sellers", ["seller_id", "uuid", "references sellers"], ["amount_minor", "bigint"], ["commission_minor", "bigint"], ["status", "text"], ["provider_reference", "text", "unique"]); rel("sellers", "payouts", "receives"); api("GET", "/payouts", "Payout history", "Seller (own), administrator"); }
  if (has("subscriptions")) { const o = has("tenancy"); entity("subscriptions", "Current plan", [o ? "organisation_id" : "user_id", "uuid", `references ${o ? "organisations" : "users"}`], ["plan", "text"], ["status", "text", "trialing, active, past_due, cancelled"], ["renews_at", "timestamp"]); rel(o ? "organisations" : "users", "subscriptions", "subscribes with", "one-to-one"); api("POST", "/subscription", "Choose or change plan", o ? "Owner" : "Signed in"); }
  if (has("ledger")) {
    entity("accounts", "A balance holder", user(), ["currency", "char(3)"], ["status", "text"]);
    entity("transfers", "One movement of money", ["idempotency_key", "text", "unique, so a retry cannot pay twice"], ["status", "text"], ["reason", "text"]);
    entity("ledger_entries", "Two or more lines that add up to zero, never edited", ["transfer_id", "uuid", "references transfers"], ["account_id", "uuid", "references accounts"], ["amount_minor", "bigint", "negative or positive"]);
    rel("users", "accounts", "owns"); rel("transfers", "ledger_entries", "is made of"); rel("accounts", "ledger_entries", "changes by");
    api("GET", "/accounts/:id", "Balance and recent entries", "Owner"); api("POST", "/transfers", "Move money; needs an idempotency key", "Owner, with a second factor");
  }
  if (has("posts")) {
    entity("posts", "What people publish", user("author_id"), ["body", "text"], ["visibility", "text"]); entity("comments", "Replies", ["post_id", "uuid", "references posts"], user("author_id"), ["body", "text"]); entity("follows", "Who follows whom", user("follower_id"), user("followed_id"));
    rel("users", "posts", "writes"); rel("posts", "comments", "has"); rel("users", "follows", "follows");
    api("GET", "/feed", "Posts from followed people", "Signed in"); api("POST", "/posts", "Publish", "Signed in"); api("POST", "/reports", "Report content", "Signed in");
  }
  if (has("courses")) {
    entity("courses", "A course", user("teacher_id"), ["title", "text"], ["status", "text"]); entity("lessons", "Parts of a course", ["course_id", "uuid", "references courses"], ["title", "text"], ["position", "integer"]); entity("enrolments", "Who takes what", ["course_id", "uuid", "references courses"], user("student_id"), ["progress", "integer"]);
    rel("courses", "lessons", "contains"); rel("courses", "enrolments", "has"); rel("users", "enrolments", "joins with");
    api("GET", "/courses", "Browse courses", "Everyone"); api("POST", "/courses/:id/enrolments", "Join a course", "Student"); api("PATCH", "/enrolments/:id", "Record progress", "Student");
  }
  if (has("messaging")) { entity("conversations", "A thread", ["subject", "text"]); entity("messages", "One message", ["conversation_id", "uuid", "references conversations"], user("sender_id"), ["body", "text"], ["read_at", "timestamp"]); rel("conversations", "messages", "contains"); if (has("auth")) rel("users", "messages", "sends"); api("GET", "/conversations/:id/messages", "Read a thread", "People in it"); api("POST", "/conversations/:id/messages", "Send", "People in it"); }
  if (has("reviews")) { const p = has("catalog") ? "products" : has("booking") ? "resources" : "users"; entity("reviews", "Rating and comment", [p === "products" ? "product_id" : p === "resources" ? "resource_id" : "subject_id", "uuid", `references ${p}`], user("author_id"), ["rating", "smallint", "1 to 5"], ["body", "text"]); if (p !== "users" || has("auth")) rel(p, "reviews", "receives"); api("POST", "/reviews", "Leave a review after completion", "Customer"); }
  if (has("uploads") && !has("catalog")) { entity("files", "Uploaded files", user("owner_id"), ...tenant, ["file_key", "text"], ["mime_type", "text"], ["size_bytes", "bigint"]); if (has("auth")) rel("users", "files", "uploads"); }
  if (has("uploads", "catalog")) api("POST", "/uploads", "Get a short-lived upload link", "Signed in");
  if (has("push")) { entity("devices", "Where to send alerts", user(), ["push_token", "text", "unique"], ["platform", "text"]); if (has("auth")) rel("users", "devices", "uses"); api("POST", "/devices", "Register for alerts", "Signed in"); }
  if (has("ai")) { entity("ai_requests", "Usage and cost of each AI call", user(), ["purpose", "text"], ["input_tokens", "integer"], ["output_tokens", "integer"]); if (has("auth")) rel("users", "ai_requests", "makes"); api("POST", "/assistant", "Ask the AI, within a daily limit", "Signed in"); }
  if (has("audit", "admin")) { entity("audit_log", "Who did what, never edited", user("actor_id"), ["action", "text"], ["subject", "text"], ["details", "json"]); if (has("auth")) rel("users", "audit_log", "is recorded in"); }
  if (has("admin")) api("GET", "/admin/users", "Search people", "Administrator");
  if (has("auth") && E.length === 1) { entity("records", "The main thing people create. Rename it for your project", user("owner_id"), ["title", "text"], ["details", "json"]); rel("users", "records", "owns"); api("GET", "/records", "Own records", "Signed in"); api("POST", "/records", "Create", "Signed in"); api("PATCH", "/records/:id", "Edit", "Owner"); api("DELETE", "/records/:id", "Delete", "Owner"); }
  return { entities: E, relations: R, endpoints: A };
}
