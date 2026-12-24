import { publicUrl } from "../lib/base";
import type { Coverage } from "../data/types";
import { demoPlan, type ChatMessage } from "./demoPlanner";
import type { ParsedLocation } from "./parseRequest";
import { getModelSettings, resolvedProvider } from "./modelSettings";
import { hostOf } from "./providers";

/** One recorded runtime event, reduced to what a reader needs. Nothing here is invented: each row is a trace span. */
export interface TraceRow {
  seq: number;
  kind: "agent" | "tool" | "model" | "peer" | "error" | "other";
  label: string;
  status: string;
  durationMs?: number;
  detail?: string;
}

export interface AskResult {
  text: string;
  mode: "demo" | "model";
  modeLabel: string;
  trace: TraceRow[];
}

interface RuntimeTraceEvent {
  seq: number;
  phase: string;
  kind: string;
  status?: string;
  agent?: string;
  tool?: string;
  durationMs?: number;
  error?: string;
  model?: string;
  routerHost?: string;
  resultPreview?: string;
  origin?: string;
}
interface RuntimeEngine {
  loadTop(): Promise<unknown>;
  runTurn(text: string): Promise<{ text: string }>;
  mockLLM: boolean;
  onConsent: ((info: unknown) => Promise<string>) | null;
  trace: { events: RuntimeTraceEvent[] };
}

/** What the runtime tells the visitor before it contacts another site. */
export interface ConsentRequest {
  kind: string;
  peerLabel: string;
  peerOrigin: string;
  requestText: string;
  est?: { totalTokens?: number; costText?: string | null };
  phase?: string;
}
export type ConsentDecision = "allow" | "always" | "decline";
type ConsentHandler = (request: ConsentRequest) => Promise<ConsentDecision>;
export const DEMO_LABEL = "Demonstration mode. Fixed rules stand in for a language model, so no model was used.";

function rowOf(e: RuntimeTraceEvent): TraceRow | null {
  if (e.phase !== "end") return null;
  const base = { seq: e.seq, status: e.status ?? "ok", durationMs: e.durationMs };
  switch (e.kind) {
    case "agent":
      return { ...base, kind: "agent", label: `Agent ${e.agent ?? "?"}`, detail: e.error };
    case "tool": {
      // A hand-off to another site's network names that site in its result. Say so, so a visitor can tell it from an internal agent.
      const peer = /"source":\{"origin":"([^"]+)"/.exec(e.resultPreview ?? "")?.[1];
      const label = e.tool?.startsWith("website_") ? `Site action ${e.tool}` : peer && peer !== location.host ? `Peer network ${peer} (${e.tool ?? "?"})` : `Delegated to ${e.tool ?? "?"}`;
      return { ...base, kind: peer && peer !== location.host ? "peer" : "tool", label, detail: e.error ?? e.resultPreview?.slice(0, 160) };
    }
    case "model_call":
      return { ...base, kind: "model", label: `Model call (${e.model ?? "?"} via ${e.routerHost ?? "?"})`, detail: e.error };
    case "remote":
    case "peer":
      return { ...base, kind: "peer", label: `Peer network ${e.origin ?? ""}`, detail: e.error };
    default:
      return e.status === "error" ? { ...base, kind: "error", label: `${e.kind} failed`, detail: e.error } : null;
  }
}

/**
 * Starts the official browser runtime without its stock chat UI and runs the published network.
 * Consent for contacting other sites fails closed until a consent dialog is wired in.
 */
export class AgentService {
  private enginePromise: Promise<RuntimeEngine> | null = null;
  private consentHandler: ConsentHandler | null = null;
  private engineKey = "";
  /** The visitor-facing consent step. With no handler attached, every contact with another site is declined. */
  setConsentHandler(handler: ConsentHandler | null): void {
    this.consentHandler = handler;
  }
  /** Call when the visitor's model settings change, so the next question starts a fresh engine with them. */
  resetModel(): void {
    this.enginePromise = null;
  }
  private locations: ParsedLocation[] = [];

  setCoverage(coverage: Coverage): void {
    this.locations = coverage.locations.map((l) => ({ id: l.id, label: l.label, role: l.role, aliases: l.aliases }));
  }

  private async start(): Promise<RuntimeEngine> {
    const root = new URL(publicUrl(""), location.origin).href;
    const load = (file: string) => import(/* @vite-ignore */ new URL(`runtime/${file}`, root).href);
    const [runtime, llm] = await Promise.all([load("index.js"), load("llm.js")]);

    // Stand in for a language model only on the runtime's own mock route (browser://mock).
    const proto = llm.LlmClient.prototype as { chat: (this: { baseUrl: string; trace?: { start: Function; end: Function } }, req: Record<string, unknown>) => Promise<unknown> };
    const original = proto.chat;
    const locations = () => this.locations;
    proto.chat = async function (this: { baseUrl: string; trace?: { start: Function; end: Function } }, req: Record<string, unknown>) {
      if (this.baseUrl !== "browser://mock") return original.call(this, req);
      const tools = (req["tools"] as Array<{ function: { name: string } }> | undefined) ?? [];
      const names = tools.map((t) => t.function.name);
      const span = this.trace?.start("model_call", {
        parent: req["parentSpan"], origin: req["origin"], model: "accesschain-demo-planner", mock: true, routerHost: "browser://mock",
        routeKind: "demo-planner", toolNames: names,
      });
      const step = demoPlan((req["messages"] as ChatMessage[]) ?? [], names, locations());
      const result = {
        content: step.content,
        toolCalls: step.toolCall
          ? [{ id: `demo_${Date.now()}_${step.toolCall.name}`, type: "function", function: { name: step.toolCall.name, arguments: JSON.stringify(step.toolCall.arguments) } }]
          : [],
        finishReason: step.toolCall ? "tool_calls" : "stop",
        usage: null,
        model: "neuro-san-mock-browser",
      };
      if (step.content) (req["onContentDelta"] as ((t: string) => void) | undefined)?.(step.content);
      this.trace?.end(span, { finishReason: result.finishReason, toolCalls: result.toolCalls.map((t) => t.function.name), mock: true, verifiedReal: false, routeKind: "demo-planner" });
      return result;
    };

    const trace = new runtime.TraceBus();
    const own = getModelSettings();
    const provider = own ? resolvedProvider(own) : null;
    this.engineKey = own ? `${own.providerId}|${own.model}|${own.key.length}` : "";
    const engine: RuntimeEngine = new runtime.Engine({
      originUrl: root,
      trace,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", root).href,
      // The visitor's key goes only to the router of the provider they chose, through the runtime's own client.
      ...(own && provider ? { byokKey: own.key, routerOverride: provider.router, modelOverride: own.model || provider.model } : {}),
    });
    // Contacting another site needs the visitor's answer. Anything other than an explicit allow is a decline.
    engine.onConsent = async (info) => {
      const handler = this.consentHandler;
      if (!handler) return "decline";
      try {
        const answer = await handler(info as ConsentRequest);
        return answer === "allow" || answer === "always" ? answer : "decline";
      } catch {
        return "decline";
      }
    };
    await engine.loadTop();
    return engine;
  }

  private engine(): Promise<RuntimeEngine> {
    if (!this.enginePromise) {
      this.enginePromise = this.start().catch((error) => {
        this.enginePromise = null;
        throw error;
      });
    }
    return this.enginePromise;
  }

  /** Runs one visitor message through the published network. Throws if the runtime cannot start or run. */
  async ask(text: string): Promise<AskResult> {
    const engine = await this.engine();
    const before = engine.trace.events.length;
    const answer = await engine.runTurn(text);
    const rows = engine.trace.events.slice(before).map(rowOf).filter((r): r is TraceRow => r !== null);
    const demo = engine.mockLLM;
    const own = getModelSettings();
    const label = own ? `Language model ${own.model || resolvedProvider(own).model || "(provider default)"} at ${hostOf(resolvedProvider(own).router)}, using your own key.` : "Language model via your configured router.";
    return { text: answer.text, mode: demo ? "demo" : "model", modeLabel: demo ? DEMO_LABEL : label, trace: rows };
  }
}

export const agentService = new AgentService();
