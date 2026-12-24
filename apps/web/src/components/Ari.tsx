/**
 * Ari the otter: an original 2D character in SVG.
 * A brown river otter with a cream belly, a forest-green scarf and an orange backpack.
 * Poses come from application state (see useAriState). The only motion is a slow blink and one wave
 * when Ari first appears, and reduced-motion settings remove both.
 */
export type AriState = "idle" | "checking" | "barrier" | "alternative" | "success" | "confirm" | "uncertain";

export const ARI_DESCRIPTION: Record<AriState, string> = {
  idle: "Ari is ready to help",
  checking: "Ari is checking information",
  barrier: "Ari found a barrier",
  alternative: "Ari is presenting an alternative",
  success: "Ari finished the assessment",
  confirm: "Ari is waiting for your confirmation",
  uncertain: "Ari could not get reliable information",
};

const OUT = { stroke: "var(--otter-line)", strokeWidth: 3.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** An arm: a dark outline under a fur-colored stroke, ending in a paw. */
function Arm({ d, paw }: { d: string; paw: [number, number] }) {
  return (
    <g>
      <path d={d} fill="none" stroke="var(--otter-line)" strokeWidth="20" strokeLinecap="round" />
      <path d={d} fill="none" stroke="var(--otter)" strokeWidth="13" strokeLinecap="round" />
      <circle cx={paw[0]} cy={paw[1]} r="9.5" fill="var(--otter)" {...OUT} />
      <circle cx={paw[0]} cy={paw[1] + 2} r="3" fill="var(--otter-dark)" />
    </g>
  );
}

function Eyes({ state }: { state: AriState }) {
  if (state === "success") {
    return (
      <g fill="none" stroke="var(--otter-eye)" strokeWidth="4" strokeLinecap="round">
        <path d="M65 70 Q74 59 83 70" />
        <path d="M117 70 Q126 59 135 70" />
      </g>
    );
  }
  const big = state === "barrier";
  const look = state === "checking" ? [0, 3] : state === "uncertain" ? [-2, -2] : state === "alternative" ? [3, 0] : [0, 0];
  return (
    <g className="otter-eyes">
      {[74, 126].map((cx) => (
        <g key={cx}>
          <ellipse cx={cx} cy="69" rx={big ? 9.5 : 8} ry={big ? 12 : 10} fill="var(--otter-eye)" />
          <circle cx={cx + 3 + look[0]!} cy={64 + look[1]!} r="3.2" fill="#FFFFFF" />
          <circle cx={cx - 2 + look[0]!} cy={74 + look[1]!} r="1.5" fill="#FFFFFF" />
        </g>
      ))}
    </g>
  );
}

function Brows({ state }: { state: AriState }) {
  const s = { fill: "none", stroke: "var(--otter-line)", strokeWidth: 3.2, strokeLinecap: "round" as const };
  switch (state) {
    case "barrier":
      return (<g {...s}><path d="M64 50 Q74 42 86 48" /><path d="M114 48 Q126 42 136 50" /></g>);
    case "confirm":
      return (<g {...s}><path d="M64 52 Q74 46 86 52" /><path d="M114 50 Q126 42 136 48" /></g>);
    case "uncertain":
      return (<g {...s}><path d="M64 56 L86 54" /><path d="M114 48 Q126 42 136 50" /></g>);
    case "checking":
      return (<g {...s}><path d="M64 54 L86 52" /><path d="M114 52 L136 54" /></g>);
    case "success":
      return null;
    default:
      return (<g {...s}><path d="M64 53 Q74 48 86 53" /><path d="M114 53 Q126 48 136 53" /></g>);
  }
}

function Mouth({ state }: { state: AriState }) {
  const s = { fill: "none", stroke: "var(--otter-line)", strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (state) {
    case "barrier":
      return <ellipse cx="100" cy="103" rx="5.5" ry="6.5" fill="var(--otter-line)" />;
    case "success":
      return <g><path d="M84 96 Q100 118 116 96 Z" fill="var(--otter-line)" stroke="var(--otter-line)" strokeWidth="3" strokeLinejoin="round" /><path d="M92 107 Q100 112 108 107 Q100 102 92 107Z" fill="#E7727A" /></g>;
    case "uncertain":
      return <path d="M88 102 q6 -6 12 0 t12 0" {...s} />;
    case "confirm":
      return <path d="M90 102 Q95 98 100 102 T110 102" {...s} />;
    case "checking":
      return <path d="M92 101 Q100 105 108 101" {...s} />;
    default:
      return <path d="M86 98 Q100 112 114 98" {...s} />;
  }
}

function Pose({ state }: { state: AriState }) {
  switch (state) {
    case "checking":
      return (
        <g>
          <Arm d="M60 142 C50 160 56 178 68 184" paw={[70, 184]} />
          <rect x="66" y="158" width="68" height="46" rx="6" fill="#FFF6DF" stroke="var(--otter-line)" strokeWidth="3" />
          <path d="M100 158 V204 M66 181 H134" stroke="var(--otter-line)" strokeWidth="1.6" opacity="0.35" />
          <path d="M74 196 C84 186 92 192 100 180 S120 176 126 166" fill="none" stroke="var(--ari-orange)" strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
          <circle cx="126" cy="166" r="5" fill="var(--ari-orange)" stroke="var(--otter-line)" strokeWidth="2" />
          <Arm d="M140 142 C150 160 144 178 132 184" paw={[130, 184]} />
        </g>
      );
    case "barrier":
      return (
        <g>
          <Arm d="M60 142 C50 160 52 178 60 192" paw={[60, 194]} />
          <path d="M162 150 V96" stroke="var(--otter-line)" strokeWidth="4" strokeLinecap="round" />
          <path d="M162 52 L188 98 H136 Z" fill="var(--ari-honey)" stroke="var(--otter-line)" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M162 68 V84" stroke="var(--otter-line)" strokeWidth="4" strokeLinecap="round" />
          <circle cx="162" cy="91" r="2.4" fill="var(--otter-line)" />
          <Arm d="M140 142 C156 150 164 140 162 122" paw={[162, 118]} />
        </g>
      );
    case "alternative":
      return (
        <g>
          <path d="M30 98 V204" stroke="var(--otter-line)" strokeWidth="4" strokeLinecap="round" />
          <rect x="6" y="70" width="64" height="34" rx="8" fill="var(--ari-honey)" stroke="var(--otter-line)" strokeWidth="3.5" />
          <path d="M16 87 H50 M42 79 L52 87 L42 95" fill="none" stroke="var(--otter-line)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <Arm d="M60 142 C44 148 36 140 32 124" paw={[32, 120]} />
          <Arm d="M140 142 C158 140 172 134 184 124" paw={[186, 122]} />
        </g>
      );
    case "success":
      return (
        <g>
          <Arm d="M60 142 C42 124 38 100 44 78" paw={[44, 74]} />
          <Arm d="M140 142 C158 124 162 100 156 78" paw={[156, 74]} />
          <g stroke="var(--otter-line)" strokeWidth="2">
            <circle cx="30" cy="40" r="5" fill="var(--ari-honey)" />
            <rect x="52" y="14" width="9" height="9" rx="2" fill="var(--ari-orange)" transform="rotate(20 56 18)" />
            <circle cx="172" cy="38" r="5" fill="var(--sage)" />
            <rect x="140" y="12" width="9" height="9" rx="2" fill="var(--ari-honey)" transform="rotate(-18 144 16)" />
            <circle cx="100" cy="8" r="4" fill="var(--ari-orange)" />
            <rect x="12" y="76" width="8" height="8" rx="2" fill="var(--sage)" />
            <circle cx="188" cy="82" r="4" fill="var(--ari-orange)" />
          </g>
        </g>
      );
    case "confirm":
      return (
        <g>
          <Arm d="M60 142 C60 164 80 172 98 170" paw={[100, 170]} />
          <Arm d="M140 142 C158 132 140 112 118 108" paw={[114, 108]} />
          <g>
            <circle cx="168" cy="40" r="3.4" fill="var(--c-surface)" stroke="var(--otter-line)" strokeWidth="2" />
            <circle cx="158" cy="52" r="5" fill="var(--c-surface)" stroke="var(--otter-line)" strokeWidth="2" />
            <ellipse cx="176" cy="22" rx="22" ry="16" fill="var(--c-surface)" stroke="var(--otter-line)" strokeWidth="3" />
            <path d="M170 18 q0 -6 6 -6 q6 0 6 5 q0 4 -6 6 v3" fill="none" stroke="var(--otter-line)" strokeWidth="3" strokeLinecap="round" />
            <circle cx="176" cy="33" r="1.8" fill="var(--otter-line)" />
          </g>
        </g>
      );
    case "uncertain":
      return (
        <g>
          <Arm d="M60 142 C40 146 28 152 24 164" paw={[22, 166]} />
          <Arm d="M140 142 C160 146 172 152 176 164" paw={[178, 166]} />
          <path d="M20 214 h18 m10 0 h18" stroke="var(--otter-line)" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 7" fill="none" />
        </g>
      );
    default:
      return (
        <g>
          <Arm d="M60 142 C48 162 50 180 58 192" paw={[58, 194]} />
          <g className="otter-wave">
            <Arm d="M140 142 C158 130 168 110 166 92" paw={[166, 86]} />
            <path d="M184 76 q8 6 4 16 M190 68 q12 10 6 26" fill="none" stroke="var(--otter-line)" strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
          </g>
        </g>
      );
  }
}

export function Ari({ state = "idle", size = 150, label, className = "" }: { state?: AriState; size?: number; label?: string; className?: string }) {
  const decorative = label === undefined;
  return (
    <svg
      className={`otter ${className}`.trim()}
      data-state={state}
      viewBox="0 0 200 230"
      width={size}
      height={(size * 230) / 200}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : label}
      focusable="false"
    >
      <ellipse cx="100" cy="225" rx="56" ry="6" fill="var(--otter-line)" opacity="0.16" />
      {/* tail */}
      <path d="M74 202 C30 208 6 176 14 138 C20 120 32 114 40 122 C32 144 44 168 80 178 Z" fill="var(--otter)" {...OUT} />
      <path d="M30 150 C26 164 34 180 52 188" fill="none" stroke="var(--otter-dark)" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
      {/* backpack */}
      <rect x="124" y="118" width="48" height="76" rx="18" fill="var(--otter-pack)" {...OUT} />
      <rect x="134" y="152" width="28" height="24" rx="8" fill="#C96B25" stroke="var(--otter-line)" strokeWidth="3" />
      <circle cx="148" cy="136" r="5" fill="var(--ari-honey)" stroke="var(--otter-line)" strokeWidth="2.4" />
      {/* body */}
      <g className="otter-pose" style={{ transform: state === "confirm" ? "rotate(-4deg)" : undefined }}>
        <path d="M100 104 C62 104 48 148 52 188 C54 212 78 224 100 224 C122 224 146 212 148 188 C152 148 138 104 100 104Z" fill="var(--otter)" {...OUT} />
        <ellipse cx="100" cy="178" rx="31" ry="38" fill="var(--otter-belly)" />
        <ellipse cx="74" cy="222" rx="17" ry="8" fill="var(--otter-dark)" {...OUT} />
        <ellipse cx="126" cy="222" rx="17" ry="8" fill="var(--otter-dark)" {...OUT} />
        {/* straps */}
        <path d="M82 114 C79 140 79 162 84 186 M118 114 C121 140 121 162 116 186" fill="none" stroke="#C96B25" strokeWidth="8" strokeLinecap="round" />
        <path d="M82 114 C79 140 79 162 84 186 M118 114 C121 140 121 162 116 186" fill="none" stroke="var(--otter-line)" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
        <path d="M80 150 H120" stroke="#C96B25" strokeWidth="6" strokeLinecap="round" />
        {/* head */}
        <ellipse cx="100" cy="76" rx="52" ry="43" fill="var(--otter)" {...OUT} />
        <circle cx="56" cy="46" r="12" fill="var(--otter)" {...OUT} />
        <circle cx="144" cy="46" r="12" fill="var(--otter)" {...OUT} />
        <circle cx="56" cy="47" r="5.5" fill="var(--otter-belly)" />
        <circle cx="144" cy="47" r="5.5" fill="var(--otter-belly)" />
        <ellipse cx="100" cy="92" rx="32" ry="22" fill="var(--otter-belly)" stroke="var(--otter-line)" strokeWidth="2.4" />
        <ellipse cx="100" cy="82" rx="9" ry="6.4" fill="var(--otter-line)" />
        <path d="M100 88 V94" stroke="var(--otter-line)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="62" cy="90" r="7" fill="var(--ari-orange)" opacity="0.45" />
        <circle cx="138" cy="90" r="7" fill="var(--ari-orange)" opacity="0.45" />
        <g stroke="var(--otter-line)" strokeWidth="1.8" strokeLinecap="round" opacity="0.7">
          <path d="M78 94 L56 90 M78 98 L58 100 M122 94 L144 90 M122 98 L142 100" />
        </g>
        <Eyes state={state} />
        <Brows state={state} />
        <Mouth state={state} />
        {/* scarf */}
        <path d="M54 118 C78 136 122 136 146 118 L151 138 C122 156 78 156 49 138 Z" fill="var(--otter-scarf)" {...OUT} />
        <path d="M60 128 C82 144 118 144 140 128" fill="none" stroke="var(--ari-honey)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
        <path d="M116 146 L136 184 L119 190 L106 152 Z" fill="var(--otter-scarf)" {...OUT} />
        <Pose state={state} />
      </g>
    </svg>
  );
}
