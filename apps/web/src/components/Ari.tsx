/**
 * Ari: an original 2D travel companion drawn in SVG.
 * A rounded waymark-stone body, a terracotta scarf, a satchel with a route pin and a small trail flag.
 * The state prop changes the face, the flag and a small cue. State comes from application state;
 * this component has no timers of its own except a slow blink that reduced-motion settings remove.
 */
export type AriState = "idle" | "checking" | "barrier" | "alternative" | "success" | "confirm" | "uncertain";

export const ARI_DESCRIPTION: Record<AriState, string> = {
  idle: "Ari is ready to help",
  checking: "Ari is checking information",
  barrier: "Ari found a barrier",
  alternative: "Ari is explaining an alternative",
  success: "Ari finished the assessment",
  confirm: "Ari is waiting for your confirmation",
  uncertain: "Ari could not get reliable information",
};

const FLAG_ROTATION: Record<AriState, number> = { idle: 0, checking: -8, barrier: 34, alternative: 72, success: -6, confirm: -12, uncertain: 40 };
const PUPIL: Record<AriState, [number, number]> = { idle: [0, 0], checking: [3, 1], barrier: [0, 2.5], alternative: [3, -1], success: [0, 0], confirm: [0, 0], uncertain: [-2.5, -1.5] };

function Brows({ state }: { state: AriState }) {
  const d: Record<Exclude<AriState, "success">, [string, string]> = {
    idle: ["M54 60 Q64 55 74 60", "M86 60 Q96 55 106 60"],
    checking: ["M54 59 L74 58", "M86 58 L106 59"],
    barrier: ["M54 63 L74 56", "M86 56 L106 63"],
    alternative: ["M54 60 Q64 55 74 60", "M86 54 Q96 47 106 54"],
    confirm: ["M54 55 Q64 49 74 55", "M86 55 Q96 49 106 55"],
    uncertain: ["M54 62 L74 61", "M86 55 Q96 50 106 57"],
  };
  if (state === "success") return null;
  const [l, r] = d[state];
  return (
    <g className="ari-brows" fill="none" stroke="var(--ari-outline)" strokeWidth="3.2" strokeLinecap="round">
      <path d={l} />
      <path d={r} />
    </g>
  );
}

function Mouth({ state }: { state: AriState }) {
  const stroke = { fill: "none", stroke: "var(--ari-outline)", strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (state) {
    case "checking":
      return <path d="M71 102 L89 102" {...stroke} />;
    case "barrier":
      return <ellipse cx="80" cy="103" rx="5" ry="6" fill="var(--ari-outline)" />;
    case "alternative":
      return <path d="M70 99 Q80 107 90 99" {...stroke} />;
    case "success":
      return <path d="M63 96 Q80 120 97 96 Z" fill="var(--ari-outline)" stroke="var(--ari-outline)" strokeWidth="3" strokeLinejoin="round" />;
    case "confirm":
      return <path d="M70 102 Q75 98 80 102 T90 102" {...stroke} />;
    case "uncertain":
      return <path d="M68 103 q6 -6 12 0 t12 0" {...stroke} />;
    default:
      return <path d="M68 98 Q80 110 92 98" {...stroke} />;
  }
}

function Cue({ state }: { state: AriState }) {
  const s = { fill: "none", stroke: "var(--ari-outline)", strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (state) {
    case "checking":
      return (
        <g className="ari-cue" fill="var(--ari-outline)">
          <circle cx="24" cy="44" r="3.4" />
          <circle cx="36" cy="36" r="3.4" />
          <circle cx="49" cy="31" r="3.4" />
        </g>
      );
    case "barrier":
      return (
        <g className="ari-cue">
          <path d="M26 28 L40 54 L12 54 Z" fill="var(--ari-flag)" stroke="var(--ari-outline)" strokeWidth="3" strokeLinejoin="round" />
          <path d="M26 36 v8" {...s} />
          <circle cx="26" cy="49.5" r="1.6" fill="var(--ari-outline)" />
        </g>
      );
    case "alternative":
      return (
        <g className="ari-cue" {...s}>
          <path d="M12 56 H32 M32 56 L44 44 M32 56 L44 68" />
          <path d="M39 44 h5 v5 M39 68 h5 v-5" />
        </g>
      );
    case "success":
      return (
        <g className="ari-cue" {...s} stroke="var(--ari-flag)">
          <path d="M150 16 v7 M160 22 l-5 5 M165 33 h-7" />
        </g>
      );
    case "confirm":
      return (
        <g className="ari-cue" {...s}>
          <path d="M18 40 q0 -10 10 -10 q10 0 10 9 q0 7 -8 9 v4" />
          <circle cx="30" cy="59" r="1.8" fill="var(--ari-outline)" />
        </g>
      );
    case "uncertain":
      return <path className="ari-cue" d="M6 178 h14 m8 0 h14" {...s} strokeDasharray="2 7" />;
    default:
      return null;
  }
}

export function Ari({ state = "idle", size = 150, label, className = "" }: { state?: AriState; size?: number; label?: string; className?: string }) {
  const [px, py] = PUPIL[state];
  const happy = state === "success";
  const decorative = label === undefined;
  return (
    <svg
      className={`ari ${className}`.trim()}
      data-state={state}
      viewBox="0 0 170 190"
      width={size}
      height={(size * 190) / 170}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : label}
      focusable="false"
    >
      <ellipse cx="80" cy="181" rx="40" ry="5" fill="var(--ari-outline)" opacity="0.14" />
      <g className="ari-pose" style={{ transform: state === "confirm" ? "rotate(-4deg)" : undefined }}>
        <g fill="var(--ari-outline)">
          <rect x="52" y="155" width="24" height="15" rx="7.5" />
          <rect x="84" y="155" width="24" height="15" rx="7.5" />
        </g>
        <g className="ari-flag" style={{ transform: `rotate(${FLAG_ROTATION[state]}deg)` }}>
          <path d="M122 114 C136 110 142 100 141 86" fill="none" stroke="var(--ari-outline)" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M141 86 V30" stroke="var(--ari-outline)" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M141 30 L166 38 L141 47 Z" fill="var(--ari-flag)" stroke="var(--ari-outline)" strokeWidth="3" strokeLinejoin="round" strokeDasharray={state === "uncertain" ? "4 3" : undefined} />
          <circle cx="141" cy="86" r="5.5" fill="var(--ari-body)" stroke="var(--ari-outline)" strokeWidth="3" />
        </g>
        <rect x="36" y="36" width="88" height="126" rx="44" fill="var(--ari-body)" stroke="var(--ari-outline)" strokeWidth="4" strokeDasharray={state === "uncertain" ? "9 6" : undefined} />
        <path d="M30 140 C24 134 22 122 28 114" fill="none" stroke="var(--ari-outline)" strokeWidth="6.5" strokeLinecap="round" />
        <path d="M47 94 L118 150" stroke="var(--ari-outline)" strokeWidth="5.5" strokeLinecap="round" />
        <g>
          <rect x="37" y="110" width="86" height="17" rx="8.5" fill="var(--ari-scarf)" stroke="var(--ari-outline)" strokeWidth="3.4" />
          <rect x="99" y="121" width="15" height="31" rx="6" transform="rotate(-10 106 121)" fill="var(--ari-scarf)" stroke="var(--ari-outline)" strokeWidth="3.4" />
        </g>
        <g>
          <rect x="96" y="136" width="36" height="28" rx="7" fill="var(--ari-bag)" stroke="var(--ari-outline)" strokeWidth="3.4" />
          <path d="M96 146 H132" stroke="var(--ari-outline)" strokeWidth="3" />
          <circle cx="114" cy="155" r="4.6" fill="var(--ari-flag)" stroke="var(--ari-outline)" strokeWidth="2.4" />
        </g>
        <g className="ari-face">
          <g className="ari-eyes">
            {happy ? (
              <g fill="none" stroke="var(--ari-outline)" strokeWidth="3.6" strokeLinecap="round">
                <path d="M54 80 Q64 68 74 80" />
                <path d="M86 80 Q96 68 106 80" />
              </g>
            ) : (
              [64, 96].map((cx) => (
                <g key={cx}>
                  <ellipse cx={cx} cy="77" rx="10" ry="11" fill="var(--ari-eye)" stroke="var(--ari-outline)" strokeWidth="3" />
                  <g className="ari-pupil" style={{ transform: `translate(${px}px, ${py}px)` }}>
                    <circle cx={cx} cy="77" r="5.2" fill="var(--ari-outline)" />
                    <circle cx={cx + 1.8} cy="74.8" r="1.7" fill="var(--ari-eye)" />
                  </g>
                </g>
              ))
            )}
          </g>
          <Brows state={state} />
          <circle cx="51" cy="93" r="6" fill="var(--ari-scarf)" opacity="0.55" />
          <circle cx="109" cy="93" r="6" fill="var(--ari-scarf)" opacity="0.55" />
          <Mouth state={state} />
        </g>
        <path d="M122 120 C130 124 134 130 132 138" fill="none" stroke="none" />
      </g>
      <Cue state={state} />
    </svg>
  );
}
