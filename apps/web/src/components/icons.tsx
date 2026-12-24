import type { SVGProps } from "react";
import type { Condition } from "@accesschain/core";

type P = SVGProps<SVGSVGElement>;
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false };

export const IconSupported = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.8 2.8L16.5 9.5" /></svg>);
export const IconBarrier = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg>);
export const IconUnverified = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.3a2.6 2.6 0 015 .9c0 1.7-2.5 2.1-2.5 3.8" /><path d="M12 17.2h.01" /></svg>);
export const IconConflicting = (p: P) => (<svg {...base} {...p}><path d="M4 8h13l-3-3M20 16H7l3 3" /></svg>);
export const IconOutdated = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.2 2" /></svg>);
export const IconUnavailable = (p: P) => (<svg {...base} {...p}><path d="M7 18a4.5 4.5 0 01-.6-8.96A6 6 0 0117.7 8.5 4 4 0 0117 18z" /><path d="M3.5 3.5l17 17" /></svg>);
export const IconRoute = (p: P) => (<svg {...base} {...p}><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="6" r="2.2" /><path d="M8.2 18H14a3 3 0 000-6h-4a3 3 0 010-6h5.8" /></svg>);
export const IconBookmark = (p: P) => (<svg {...base} {...p}><path d="M6.5 4h11v16L12 16l-5.5 4z" /></svg>);
export const IconCompass = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>);
export const IconGear = (p: P) => (<svg {...base} {...p}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /></svg>);
export const IconCode = (p: P) => (<svg {...base} {...p}><path d="M8.5 7L4 12l4.5 5M15.5 7L20 12l-4.5 5M13.5 5l-3 14" /></svg>);
export const IconClose = (p: P) => (<svg {...base} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const IconSend = (p: P) => (<svg {...base} {...p}><path d="M4 12l16-8-6 16-3-6.5z" /></svg>);
export const IconChevron = (p: P) => (<svg {...base} {...p}><path d="M9 6l6 6-6 6" /></svg>);
export const IconExternal = (p: P) => (<svg {...base} {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></svg>);

export const CONDITION_ICON: Record<Condition, (p: P) => JSX.Element> = {
  supported: IconSupported,
  barrier: IconBarrier,
  unverified: IconUnverified,
  conflicting: IconConflicting,
  outdated: IconOutdated,
  unavailable: IconUnavailable,
};

export const IconCaution = (p: P) => (<svg {...base} {...p}><path d="M12 4L3 20h18z" /><path d="M12 10v4.5M12 17.6h.01" /></svg>);
export const IconSearch = (p: P) => (<svg {...base} {...p}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>);
export const IconList = (p: P) => (<svg {...base} {...p}><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>);
