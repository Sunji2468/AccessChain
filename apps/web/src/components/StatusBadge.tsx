import { CONDITION_LABEL, type Condition } from "@accesschain/core";
import { CONDITION_ICON } from "./icons";

/** A condition shown as icon plus text plus border style, so it never relies on color alone. */
export function StatusBadge({ condition, label }: { condition: Condition; label?: string }) {
  const Icon = CONDITION_ICON[condition];
  return (
    <span className="status" data-condition={condition}>
      <Icon />
      <span>{label ?? CONDITION_LABEL[condition]}</span>
    </span>
  );
}
