// A scripted stand-in for the LLM client, used only in automated tests.
// Pattern follows the official examples' tests/scripted_model.mjs (Apache-2.0).
// Each chat() call returns the next step: {tool, arguments} or {text}.
export class ScriptedModel {
  constructor(steps) {
    this.steps = steps;
    this.calls = [];
  }

  async chat(request) {
    this.calls.push({
      tools: Array.from(request.tools || []),
      messages: Array.from(request.messages || []),
    });
    const step = this.steps[this.calls.length - 1];
    if (step === undefined) {
      throw new Error(`ScriptedModel ran out of steps after ${this.steps.length} replies.`);
    }
    if (step.tool) {
      return {
        content: "",
        toolCalls: [{
          id: `call-${this.calls.length}`,
          type: "function",
          function: { name: step.tool, arguments: JSON.stringify(step.arguments || {}) },
        }],
      };
    }
    return { content: step.text, toolCalls: [] };
  }

  toolNames(index) {
    return this.calls[index].tools.map((tool) => tool.function.name);
  }

  toolResults(index) {
    return this.calls[index].messages.filter((m) => m.role === "tool").map((m) => {
      try { return JSON.parse(m.content); } catch { return { raw: String(m.content) }; }
    });
  }
}
