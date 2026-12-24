// A form-less page object for the agent console and for Node tests. It answers the same
// registered site actions as the app, from the same published coverage data, and records
// proposals without applying them because this page has no planning form.
export function createStaticPage(coverage) {
  const starts = coverage.locations.filter((l) => l.role === "start");
  const destinations = coverage.locations.filter((l) => l.role === "destination");
  return {
    proposals: [],
    listSupportedJourneys() {
      return { provenance: "request-preset", journeys: coverage.samples.map((s) => ({ id: s.id, label: s.label, originId: s.originId, destinationId: s.destinationId })) };
    },
    listSupportedLocations() {
      return { coverage: coverage.coverage, locations: coverage.locations.map((l) => ({ id: l.id, label: l.label, role: l.role, kind: l.kind })) };
    },
    locationIds() {
      return { starts: starts.map((l) => l.id), destinations: destinations.map((l) => l.id) };
    },
    getVenueEntrances() {
      return { ok: false, reason: "This console has no open assessment, so there are no entrances to read." };
    },
    assessVenueEntrances() {
      return { ok: false, reason: "This console has no open assessment, so there are no entrances to assess." };
    },
    proposeJourneyRequest(args) {
      // Same rule as the app: refuse bad input and change nothing.
      for (const field of ["departTime", "returnTime"]) {
        if (args[field] !== undefined && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(args[field])) {
          return { ok: false, reason: `${field} must be HH:MM on a 24-hour clock.`, field };
        }
      }
      this.proposals.push(args);
      return { ok: true, status: "proposal_recorded", applied: false, note: "This page has no planning form. The proposal was recorded and not applied.", proposal: args };
    },
  };
}
