import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAri } from "../state/ari";
import { useSettings } from "../state/settings";
import { Ari } from "./Ari";
import { useAriState } from "./AriCompanion";
import { AriPanel } from "./AriPanel";
import { PeerConsent } from "./PeerConsent";
import { IconBookmark, IconCompass, IconGear } from "./icons";
import { Logo } from "./Logo";

const REPO = "https://github.com/Sunji2468/AccessChain";

function IconHome(props: React.SVGProps<SVGSVGElement>) {
  return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}><path d="M4 11l8-7 8 7M6 10v9h12v-9M10 19v-5h4v5" /></svg>);
}
function IconMap(props: React.SVGProps<SVGSVGElement>) {
  return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}><path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14" /></svg>);
}
function IconTrail(props: React.SVGProps<SVGSVGElement>) {
  return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="6" r="2.2" /><path d="M8.2 18H14a3 3 0 000-6h-4a3 3 0 010-6h5.8" /></svg>);
}

function ThemeToggle() {
  const { settings, update } = useSettings();
  const next = { system: "light", light: "dark", dark: "system" } as const;
  const label = settings.theme === "system" ? "system" : settings.theme;
  return (
    <button type="button" className="icon-btn theme-btn" onClick={() => update({ theme: next[settings.theme] })} aria-label={`Theme: ${label}. Switch to ${next[settings.theme]}.`}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
      </svg>
    </button>
  );
}

/** Ari's entry point in the header: always reachable, never over the page or the navigation. */
function AriEntry() {
  const { settings } = useSettings();
  const { openPanel, context } = useAri();
  const state = useAriState();
  if (settings.ari === "off") return null;
  return (
    <button type="button" className="ari-entry" onClick={() => openPanel(context)} aria-label="Ask Ari">
      <Ari state={state} size={38} />
      <span className="ari-entry-text">Ask Ari</span>
    </button>
  );
}

export function Layout() {
  const { pathname, hash } = useLocation();
  const firstRender = useRef(true);
  useEffect(() => {
    // On the first load the page starts at the top, so the first Tab reaches the skip link and the header.
    // Only moving between pages inside the app sends focus to the main content, as a screen reader needs.
    const initial = firstRender.current;
    firstRender.current = false;
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else if (!initial) {
      window.scrollTo(0, 0);
    }
    const main = document.getElementById("main");
    if (main && !hash && !initial) main.focus({ preventScroll: true });
  }, [pathname, hash]);
  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <header className="site-header">
        <div className="wrap header-row">
          <Link to="/" className="brand" aria-label="AccessChain home">
            <Logo />
            <span>AccessChain</span>
          </Link>
          <nav aria-label="Main" className="main-nav">
            <NavLink to="/explore">Explore</NavLink>
            <NavLink to="/journeys">My journeys</NavLink>
            <NavLink to="/saved">Saved</NavLink>
          </nav>
          <div className="header-tools">
            <AriEntry />
            <Link to="/plan" className="btn header-cta">Plan a journey</Link>
            <NavLink to="/settings" className="icon-btn" aria-label="Settings"><IconGear /></NavLink>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div>
            <p className="brand footer-brand"><Logo size={22} /> AccessChain</p>
            <p className="small muted">
              An open-source project for the Open Agentic Web Challenge. It is not affiliated with the MTA or any transit agency, venue or government body.
              It reports what available evidence shows and never guarantees a journey.
            </p>
          </div>
          <ul className="footer-links">
            <li><Link to="/developers">Developers</Link></li>
            <li><Link to="/settings">Settings and privacy</Link></li>
            <li><a href={REPO}>Source code</a></li>
          </ul>
        </div>
      </footer>

      <nav className="bottom-nav" aria-label="Primary">
        <NavLink to="/home"><span className="bn-icon"><IconHome /></span><span>Home</span></NavLink>
        <NavLink to="/explore"><span className="bn-icon"><IconMap /></span><span>Explore</span></NavLink>
        <NavLink to="/journeys"><span className="bn-icon"><IconTrail /></span><span>Journeys</span></NavLink>
        <NavLink to="/saved"><span className="bn-icon"><IconBookmark /></span><span>Saved</span></NavLink>
      </nav>

      <AriPanel />
      <PeerConsent />
    </>
  );
}

export { IconCompass };
