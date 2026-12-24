// Looks for API keys and private keys in every tracked file and in the whole git history.
// Usage: node scripts/secret-scan.mjs   (exit code 1 if anything is found)
// The two fake keys the tests use are listed below so that they do not count.
import { execFileSync } from "node:child_process";
const PATTERNS = [
  ["Otari key", "otk_[A-Za-z0-9_]{16,}"],
  ["OpenAI-style key", "sk-(proj-|svcacct-|or-v1-|ant-)?[A-Za-z0-9_-]{24,}"],
  ["Google key", "AIza[0-9A-Za-z_-]{30,}"],
  ["Groq key", "gsk_[A-Za-z0-9]{20,}"],
  ["Hugging Face token", "hf_[A-Za-z0-9]{30,}"],
  ["GitHub token", "(ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{30,}"],
  ["AWS access key", "AKIA[0-9A-Z]{16}"],
  ["Private key", "-----BEGIN [A-Z ]*PRIVATE KEY-----"],
  ["Key in an environment assignment", "(API_KEY|SECRET|TOKEN)[A-Z_]*[=:][\"' ]*[A-Za-z0-9_-]{24,}"],
];
const FAKE = ["gsk_test_key_for_accesschain_e2e", "gsk_peer_test_key"];
const git = (args) => { try { return execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return e.status === 1 ? "" : (() => { throw e; })(); } };
const revs = git(["rev-list", "--all"]).split("\n").filter(Boolean);
const found = [];
for (const [name, re] of PATTERNS) {
  const head = git(["grep", "-I", "-n", "-E", "-e", re, "HEAD", "--", ".", ":!package-lock.json"]);
  const hist = revs.length ? git(["grep", "-I", "-l", "-E", "-e", re, ...revs, "--", ".", ":!package-lock.json"]) : "";
  for (const line of head.split("\n").filter(Boolean)) if (!FAKE.some((f) => line.includes(f))) found.push(`${name} in HEAD: ${line.slice(0, 160)}`);
  const files = new Set(hist.split("\n").filter(Boolean).map((l) => l.split(":").slice(1).join(":")));
  for (const f of files) {
    const content = git(["grep", "-I", "-h", "-E", "-e", re, ...revs.slice(0, 200), "--", f]);
    if (content.split("\n").some((l) => l && !FAKE.some((x) => l.includes(x)))) found.push(`${name} in history: ${f}`);
  }
}
const trackedEnv = git(["ls-files"]).split("\n").filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !f.endsWith(".example"));
for (const f of trackedEnv) found.push(`Tracked environment file: ${f}`);
console.log(`Scanned HEAD and ${revs.length} commits for ${PATTERNS.length} patterns.`);
if (found.length) { console.log(found.join("\n")); process.exit(1); }
console.log("No keys or private keys found. The two fake test keys are ignored.");
