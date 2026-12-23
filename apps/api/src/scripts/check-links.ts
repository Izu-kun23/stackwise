import { seedCatalog } from "@stackwise/core";

/** Opens every link in the knowledge base and lists the ones that no longer work. */
const links = [...new Set(seedCatalog.flatMap((t) => [t.website, t.docs, t.pricingUrl, t.verifiedFrom].filter((x): x is string => !!x && x.startsWith("http"))))];
const broken: string[] = [], unclear: string[] = [];
const headers = { "user-agent": "Mozilla/5.0 (compatible; link-check)", accept: "text/html,*/*" };
async function check(url: string) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
    await res.body?.cancel();
    if ([404, 410].includes(res.status)) broken.push(`${res.status} ${url}`);
    else if (!res.ok) unclear.push(`${res.status} ${url}`);
  } catch (e) { unclear.push(`${(e as Error).name} ${url}`); }
}
const queue = [...links];
await Promise.all(Array.from({ length: 12 }, async () => { for (let u = queue.pop(); u; u = queue.pop()) await check(u); }));
console.log(`${links.length} links checked. ${broken.length} broken.`);
for (const b of broken) console.log("  broken ", b);
for (const b of unclear) console.log("  could not tell ", b);
process.exitCode = broken.length ? 1 : 0;
