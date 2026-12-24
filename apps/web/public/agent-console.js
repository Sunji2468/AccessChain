// Boots the official browser runtime against this site's published network.
// The page object below is what site-actions.js wraps. The app shell will replace it
// with the real journey store; this console keeps a small, honest implementation.
const dataUrl = new URL("./data/supported-journeys.json", import.meta.url);
const data = await (await fetch(dataUrl, { credentials: "omit" })).json();

globalThis.AccessChainPage = {
  listSupportedJourneys() {
    return { provenance: data.provenance, journeys: data.journeys };
  },
};

const status = document.querySelector("#assistant-status");
try {
  const siteBase = new URL("./", import.meta.url).href;
  const { boot } = await import("./runtime/index.js");
  const booted = await boot("#agent-app", {
    originUrl: siteBase,
    sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
  });
  status.textContent = booted.engine.mockLLM
    ? "Runtime ready. Using the deterministic mock router (no real model)."
    : "Runtime ready.";
} catch (error) {
  status.textContent = "The runtime could not start: " + (error && error.message ? error.message : error);
  console.error(error);
}
