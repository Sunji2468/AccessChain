/**
 * Original flat illustration: a home with a ramp, a station with stairs and a glass elevator,
 * an elevated train line and a museum-style destination with a ramp.
 * The dashed line shows how the parts connect in the story. It is not a map or a verified route.
 */
export function CityJourney() {
  return (
    <svg className="city" viewBox="0 0 960 320" role="img" aria-labelledby="city-title city-desc" focusable="false">
      <title id="city-title">Illustration of a journey in five connected parts</title>
      <desc id="city-desc">
        A home with a ramp at the front door, a station with stairs and a glass elevator, an elevated train line, and a destination building with a ramp.
        A dashed line links them to show that every part of a trip has to work. It is an illustration, not a map.
      </desc>
      <rect className="il-ground" x="0" y="268" width="960" height="52" />
      <path className="il-line" d="M0 268H960" fill="none" strokeWidth="3" />
      <path className="il-walk" d="M18 292h46M92 292h46M166 292h46M240 292h46M314 292h46M388 292h46M462 292h46M536 292h46M610 292h46M684 292h46M758 292h46M832 292h46" fill="none" strokeWidth="3" strokeLinecap="round" />

      {/* Home */}
      <g>
        <polygon className="il-roof il-line" points="30,168 100,116 170,168" strokeWidth="3.5" strokeLinejoin="round" />
        <rect className="il-wall il-line" x="40" y="168" width="120" height="100" strokeWidth="3.5" />
        <rect className="il-lit il-line" x="54" y="186" width="28" height="28" strokeWidth="3" />
        <rect className="il-door il-line" x="104" y="218" width="30" height="50" strokeWidth="3" />
        <polygon className="il-ramp il-line" points="40,268 104,268 104,256" strokeWidth="3" strokeLinejoin="round" />
      </g>
      <g>
        <rect className="il-line" x="206" y="232" width="8" height="36" fill="var(--c-primary)" />
        <circle className="il-green il-line" cx="210" cy="216" r="26" strokeWidth="3" />
      </g>

      {/* Station */}
      <g>
        <rect className="il-wall il-line" x="300" y="176" width="160" height="92" strokeWidth="3.5" />
        <rect className="il-slab" x="290" y="162" width="180" height="16" rx="3" />
        <path className="il-line" d="M306 268h16v-13h16v-13h16v-13h16v-13h16v-13" fill="none" strokeWidth="3.5" strokeLinejoin="round" />
        <rect className="il-glass il-line" x="486" y="104" width="38" height="164" strokeWidth="3.5" />
        <path className="il-line" d="M505 104v164" strokeWidth="1.6" opacity="0.5" />
        <rect className="il-cabin il-line" x="490" y="196" width="30" height="42" strokeWidth="3" />
        <circle className="il-roundel" cx="352" cy="140" r="15" />
        <circle cx="352" cy="140" r="5" fill="var(--c-bg)" />
      </g>
      <g>
        <rect className="il-slab" x="270" y="92" width="560" height="14" rx="3" />
        <rect className="il-slab" x="340" y="106" width="10" height="56" />
        <rect className="il-slab" x="660" y="106" width="10" height="162" />
        <rect className="il-train il-line" x="560" y="54" width="200" height="38" rx="10" strokeWidth="3.5" />
        <g fill="var(--c-bg)" stroke="var(--c-primary)" strokeWidth="2.4">
          <rect x="576" y="62" width="30" height="16" rx="3" />
          <rect x="618" y="62" width="30" height="16" rx="3" />
          <rect x="660" y="62" width="30" height="16" rx="3" />
          <rect x="702" y="62" width="30" height="16" rx="3" />
        </g>
      </g>

      {/* Destination */}
      <g>
        <polygon className="il-roof il-line" points="752,194 840,140 928,194" strokeWidth="3.5" strokeLinejoin="round" />
        <rect className="il-wall il-line" x="762" y="194" width="156" height="74" strokeWidth="3.5" />
        <g className="il-line" fill="var(--c-bg)" strokeWidth="3">
          <rect x="776" y="200" width="12" height="68" />
          <rect x="802" y="200" width="12" height="68" />
          <rect x="866" y="200" width="12" height="68" />
          <rect x="892" y="200" width="12" height="68" />
        </g>
        <rect className="il-door il-line" x="826" y="226" width="30" height="42" strokeWidth="3" />
        <polygon className="il-ramp il-line" points="700,268 762,268 762,252" strokeWidth="3" strokeLinejoin="round" />
      </g>

      {/* Connection story (not a route) */}
      <path className="il-link" d="M119 262 H505 V100 H700 Q748 100 748 150 V248 Q748 262 770 262 H841" fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 12" />
      <g className="il-node">
        <circle cx="119" cy="262" r="8" />
        <circle cx="505" cy="262" r="8" />
        <circle cx="505" cy="100" r="8" />
        <circle cx="748" cy="150" r="8" />
        <circle cx="841" cy="262" r="8" />
      </g>
    </svg>
  );
}
