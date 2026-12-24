// Usage: node scripts/add-peer.mjs <partner network URL> "<label shown on the consent card>"
// Edits public/accesschain_journey.hocon and public/agent-manifest.json. Then run `npm run agent:build`.
// Check the partner first: node ../../vendor/agentify-website/scripts/check_partner.mjs <url> --origin <this site's origin>
import { readFile, writeFile } from "node:fs/promises";
import { withPeerSource } from "./peer-config.mjs";
const [url, label] = process.argv.slice(2);
if (!url) { console.error('Usage: node scripts/add-peer.mjs <partner network URL> "<label>"'); process.exit(2); }
const dir = new URL("../public/", import.meta.url);
const hocon = await readFile(new URL("accesschain_journey.hocon", dir), "utf8");
const manifest = await readFile(new URL("agent-manifest.json", dir), "utf8");
const next = withPeerSource(hocon, manifest, url, label);
await writeFile(new URL("accesschain_journey.hocon", dir), next.hocon);
await writeFile(new URL("agent-manifest.json", dir), next.manifest);
console.log(`Added ${url} as a partner. Now run: npm run agent:build`);
