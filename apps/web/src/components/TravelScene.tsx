/**
 * Original flat illustration: a home with a ramp, a station with a glass elevator and an elevated train,
 * and a museum with grand steps in front and a ramped side door. The dotted line shows how the parts of a
 * trip depend on each other. It is a story, not a map or a verified route.
 */
export function TravelScene() {
  return (
    <svg className="scene" viewBox="0 0 640 420" role="img" aria-labelledby="scene-title scene-desc" focusable="false">
      <title id="scene-title">An illustrated journey from home to a museum</title>
      <desc id="scene-desc">
        A home with a ramp, a station with a glass elevator and an elevated train, and a museum with grand front steps and a ramped side door.
        A dotted line connects them to show that every part of a trip has to work. It is an illustration, not a map.
      </desc>
      <path className="sc-blob" d="M40 150 C24 80 120 30 220 52 C320 6 470 30 530 92 C612 126 626 222 566 270 L90 284 C14 244 22 190 40 150Z" />
      <circle className="sc-sun" cx="548" cy="78" r="34" />
      <g className="sc-cloud"><path d="M96 92 q8 -22 32 -16 q10 -18 34 -6 q24 -4 26 18 q-6 14 -24 12 H104 q-14 0 -10 -8Z" /><path d="M330 62 q6 -16 24 -10 q8 -12 26 -4 q16 0 16 14 q-4 10 -18 8 h-42 q-8 -2 -6 -8Z" /></g>
      <path className="sc-hill-back" d="M0 322 C110 290 230 330 340 308 C450 286 540 322 640 300 V420 H0Z" />
      <path className="sc-hill" d="M0 342 C120 316 220 352 330 334 C440 316 540 346 640 328 V420 H0Z" />

      {/* home */}
      <g>
        <path className="sc-roof sc-ink" d="M30 246 L94 190 L158 246Z" />
        <rect className="sc-wall sc-ink" x="42" y="244" width="104" height="92" rx="8" />
        <rect className="sc-window sc-ink" x="56" y="262" width="26" height="26" rx="6" />
        <rect className="sc-door sc-ink" x="100" y="286" width="30" height="50" rx="8" />
        <path className="sc-ramp sc-ink" d="M44 338 L100 338 L100 322Z" />
      </g>
      <g><rect className="sc-trunk" x="186" y="296" width="8" height="40" /><circle className="sc-leaf sc-ink" cx="190" cy="282" r="26" /></g>

      {/* station and train */}
      <g>
        <rect className="sc-rail" x="212" y="168" width="330" height="12" rx="6" />
        <rect className="sc-rail" x="270" y="180" width="10" height="70" />
        <rect className="sc-rail" x="480" y="180" width="10" height="150" />
        <rect className="sc-train sc-ink" x="360" y="118" width="170" height="50" rx="22" />
        <g className="sc-train-win"><rect x="376" y="130" width="28" height="18" rx="6" /><rect x="412" y="130" width="28" height="18" rx="6" /><rect x="448" y="130" width="28" height="18" rx="6" /><rect x="484" y="130" width="28" height="18" rx="6" /></g>
        <rect className="sc-wall sc-ink" x="220" y="262" width="146" height="74" rx="12" />
        <rect className="sc-slab" x="212" y="250" width="162" height="16" rx="8" />
        <circle className="sc-sign" cx="262" cy="236" r="13" />
        <path className="sc-steps sc-ink" d="M230 338 h14 v-12 h14 v-12 h14 v-12 h14 v-12" />
        <rect className="sc-glass sc-ink" x="384" y="168" width="38" height="168" rx="10" />
        <rect className="sc-cabin sc-ink" x="388" y="262" width="30" height="42" rx="8" />
      </g>

      {/* museum */}
      <g>
        <path className="sc-roof sc-ink" d="M446 262 L526 202 L606 262Z" />
        <rect className="sc-wall sc-ink" x="456" y="260" width="140" height="76" rx="8" />
        <g className="sc-col"><rect x="470" y="266" width="10" height="70" rx="4" /><rect x="494" y="266" width="10" height="70" rx="4" /><rect x="548" y="266" width="10" height="70" rx="4" /></g>
        <path className="sc-steps sc-ink" d="M486 338 h42 M490 330 h34 M494 322 h26" />
        <rect className="sc-door sc-ink" x="570" y="288" width="22" height="48" rx="7" />
        <path className="sc-ramp sc-ink" d="M530 338 L570 338 L570 318Z" />
      </g>
      <g><rect className="sc-trunk" x="612" y="300" width="7" height="36" /><circle className="sc-leaf sc-ink" cx="615" cy="288" r="20" /></g>

      {/* the story: how the parts connect (not a route) */}
      <path className="sc-link" d="M115 334 C180 350 300 352 403 336 V190 H420 C470 190 506 216 520 300 C524 322 540 330 580 334" />
      <g className="sc-pin"><circle cx="115" cy="334" r="9" /><circle cx="403" cy="262" r="9" /><circle cx="520" cy="300" r="9" /><circle cx="581" cy="334" r="9" /></g>
    </svg>
  );
}
