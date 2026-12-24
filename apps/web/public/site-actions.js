// Registers AccessChain's page operations with the official agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on the page object that the app publishes as
// globalThis.AccessChainPage before it boots the runtime. The app's own buttons and
// the agents call the same methods, so there is one set of rules.
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.listSupportedJourneysAction());
  }

  /**
   * Return the page object the app published, or throw so the runtime reports it.
   *
   * :return: The page object.
   */
  static page() {
    const page = globalThis.AccessChainPage;
    if (!page) {
      throw new Error("AccessChain page object is not available.");
    }
    return page;
  }

  /**
   * Describe the read that lists the journeys AccessChain can assess.
   *
   * :return: The action definition.
   */
  static listSupportedJourneysAction() {
    return {
      name: "list_supported_journeys",
      description: "List the journeys AccessChain can assess, each with its id, label, city and data provenance. Changes nothing. Call it before answering which journeys are supported.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => SiteActions.page().listSupportedJourneys(),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
