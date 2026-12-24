// Registers AccessChain's page operations with the official agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on the page object that the app publishes as
// globalThis.AccessChainPage before it boots the runtime. The app's own buttons and
// the agents call the same methods, so there is one set of rules.
const REQUIREMENT_KINDS = ["step_free", "wheelchair_vehicle", "max_walk", "accessible_restroom", "rest_opportunity", "avoid_stairs"];

class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.listSupportedJourneysAction());
    actions.register(SiteActions.listSupportedLocationsAction());
    actions.register(SiteActions.proposeJourneyRequestAction());
    actions.register(SiteActions.getVenueEntrancesAction());
    actions.register(SiteActions.assessVenueEntrancesAction());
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
   * Describe the read that lists the sample journeys.
   *
   * :return: The action definition.
   */
  static listSupportedJourneysAction() {
    return {
      name: "list_supported_journeys",
      description: "List the sample journeys AccessChain offers, each with its id, label, start and destination ids. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => SiteActions.page().listSupportedJourneys(),
    };
  }

  /**
   * Describe the read that lists the places a journey can start or end.
   *
   * :return: The action definition.
   */
  static listSupportedLocationsAction() {
    return {
      name: "list_supported_locations",
      description: "List the supported New York City start areas and destination venues with their ids, labels and roles. Call it before proposing a journey request. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => SiteActions.page().listSupportedLocations(),
    };
  }

  /**
   * Describe the read of documented entrance records for the venue of the open assessment.
   *
   * :return: The action definition.
   */
  static getVenueEntrancesAction() {
    return {
      name: "get_venue_entrances",
      description: "Read the documented entrances of the venue in the open assessment: each entrance's name, level, source-given location (or null), documented opening windows, and the statements sources made about it with their sources and timestamps. Changes nothing. Returns ok false when no assessment is open.",
      effect: "read",
      inputSchema: { type: "object", properties: { venueId: { type: "string", description: "Venue id. Leave out for the venue in the open assessment." } }, additionalProperties: false },
      execute: (args) => SiteActions.page().getVenueEntrances(args ?? {}),
    };
  }

  /**
   * Describe the read of the deterministic engine's entrance result.
   *
   * :return: The action definition.
   */
  static assessVenueEntrancesAction() {
    return {
      name: "assess_venue_entrances",
      description: "Read the deterministic engine's assessment of each entrance of the venue in the open assessment, for the visitor's requirements and chosen arrival time: condition, reason code, whether it is open at arrival, what is still to confirm, the main entrance's problem and the best documented option. The result is final. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: { venueId: { type: "string", description: "Venue id. Leave out for the venue in the open assessment." } }, additionalProperties: false },
      execute: (args) => SiteActions.page().assessVenueEntrances(args ?? {}),
    };
  }

  /**
   * Describe the write that proposes values for the planning form.
   *
   * :return: The action definition.
   */
  static proposeJourneyRequestAction() {
    const ids = SiteActions.page().locationIds();
    return {
      name: "propose_journey_request",
      description: "Propose values for the journey planning form from what the visitor said. Nothing is applied until the visitor reviews and accepts the proposal on the page. Use only ids from website_list_supported_locations and only details the visitor gave. Omit anything they did not say.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          originId: { type: "string", enum: ids.starts, description: "Start area id." },
          destinationId: { type: "string", enum: ids.destinations, description: "Destination venue id." },
          departTime: { type: "string", minLength: 5, maxLength: 5, description: "Departure time as HH:MM on a 24-hour clock, such as 09:30." },
          returnTime: { type: "string", minLength: 5, maxLength: 5, description: "Return time as HH:MM on a 24-hour clock, such as 16:00." },
          requirements: {
            type: "array",
            maxItems: 6,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["kind", "level"],
              properties: {
                kind: { type: "string", enum: REQUIREMENT_KINDS },
                level: { type: "string", enum: ["essential", "preference"], description: "essential means a dealbreaker; preference means nice to have." },
                maxMeters: { type: "integer", minimum: 50, maximum: 5000, description: "Only for max_walk: the longest continuous walk, in meters." },
              },
            },
          },
        },
      },
      execute: (args) => SiteActions.page().proposeJourneyRequest(args),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
