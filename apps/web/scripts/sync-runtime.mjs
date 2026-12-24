// Copies the official, unmodified browser runtime from vendor/ into public/runtime.
// The runtime is never edited here; see vendor/PROVENANCE.md.
import { cp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.resolve(here, "../../../vendor/agentify-website/runtime");
const target = path.resolve(here, "../public/runtime");
await rm(target, { recursive: true, force: true });
await cp(source, target, { recursive: true });
console.log(`runtime synced: ${path.relative(process.cwd(), target) || target}`);
