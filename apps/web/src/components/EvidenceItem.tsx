import type { EvidenceRole, Observation, Source } from "@accesschain/core";
import { AUTHORITY_LABEL, PROVENANCE_LABEL, ROLE_LABEL, ageText, formatTime } from "../lib/format";
import { IconExternal } from "./icons";

/** One observation with everything a reader needs to judge it: who said it, how, when, and why it mattered. */
export function EvidenceItem({ observation, source, role, asOf }: { observation: Observation; source?: Source; role?: EvidenceRole; asOf: string }) {
  const failed = observation.finding === "source_unavailable";
  return (
    <article className="evidence" data-provenance={observation.provenance} aria-label={`Evidence from ${source?.name ?? observation.sourceId}`}>
      <header>
        <h4>{source?.name ?? observation.sourceId}</h4>
        <ul className="tags" aria-label="About this source">
          <li className={`tag ${observation.provenance === "synthetic" ? "synthetic" : ""}`}>{PROVENANCE_LABEL[observation.provenance]}</li>
          {source && <li className="tag">{AUTHORITY_LABEL[source.authority]}</li>}
          {role && <li className="tag role">{ROLE_LABEL[role]}</li>}
        </ul>
      </header>
      <p className="claim">{observation.claim}</p>
      {failed && observation.failureReason && <p className="small"><strong>Why it failed:</strong> {observation.failureReason}</p>}
      {observation.excerpt && <p className="small excerpt"><span className="visually-hidden">Excerpt: </span>“{observation.excerpt}”</p>}
      <p className="small muted">
        Retrieved {formatTime(observation.retrievedAt)} ({ageText(observation.retrievedAt, asOf)} the assessment). Kind: {observation.evidenceKind.replace(/_/g, " ")}.
        {source && (
          <>
            {" "}
            <a href={source.url} rel="noreferrer">
              Open source <IconExternal width={13} height={13} style={{ verticalAlign: "-2px" }} />
            </a>
          </>
        )}
      </p>
      {source?.attribution && <p className="small muted">{source.attribution}</p>}
    </article>
  );
}
