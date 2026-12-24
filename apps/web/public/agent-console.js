// Boots the official browser runtime against this site's published network, in its own page.
// The page object comes from console-page.js, which reads the published coverage data.
import { createStaticPage } from "./console-page.js";

const coverage = await (await fetch(new URL("./data/coverage.json", import.meta.url), { credentials: "omit" })).json();
globalThis.AccessChainPage = createStaticPage(coverage);

const status = document.querySelector("#assistant-status");
try {
  const siteBase = new URL("./", import.meta.url).href;
  const { boot } = await import("./runtime/index.js");
  const booted = await boot("#agent-app", {
    originUrl: siteBase,
    sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
  });
  status.textContent = booted.engine.mockLLM
    ? "Runtime ready. Using the runtime's generic mock router (no language model)."
    : "Runtime ready.";
} catch (error) {
  status.textContent = "The runtime could not start: " + (error && error.message ? error.message : error);
  console.error(error);
}
