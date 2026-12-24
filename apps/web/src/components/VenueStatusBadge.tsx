import { VENUE_STATUS_CONDITION, VENUE_STATUS_LABEL, type VenueStatus } from "../lib/venueStatus";
import { CONDITION_ICON, IconCaution } from "./icons";

export function VenueStatusBadge({ status }: { status: VenueStatus }) {
  const Icon = status === "check" ? IconCaution : CONDITION_ICON[VENUE_STATUS_CONDITION[status]];
  return (
    <span className="status" data-condition={VENUE_STATUS_CONDITION[status]}>
      <Icon />
      <span>{VENUE_STATUS_LABEL[status]}</span>
    </span>
  );
}
