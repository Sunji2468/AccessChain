import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSettings } from "../state/settings";
import { AriPanel } from "./AriPanel";
import { IconBookmark, IconCode, IconCompass, IconGear, IconRoute } from "./icons";
import { Logo } from "./Logo";

const REPO = "https://github.com/Sunji2468/AccessChain";

function ThemeToggle() {
  const { settings, update } = useSettings();
  const next = { system: "light", light: "dark", dark: "system" } as const;
  const label = settings.theme === "system" ? "system" : settings.theme;
  return (
    <button type="button" className="icon-btn theme-btn" onClick={() => update({ theme: next[settings.theme] })} aria-label={`Theme: ${label}. Switch to ${next[settings.theme]}.`}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
      </svg>
    </button>
  );
}

export function Layout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
    const main = document.getElementById("main");
    if (main && !hash) main.focus({ preventScroll: true });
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
            <NavLink to="/plan">Plan a journey</NavLink>
            <Link to="/#how-it-works">How it works</Link>
            <NavLink to="/explore">Explore</NavLink>
            <NavLink to="/developers">Developers</NavLink>
          </nav>
          <div className="header-tools">
            <NavLink to="/settings" className="icon-btn settings-link" aria-label="Settings"><IconGear /></NavLink>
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
        <NavLink to="/plan"><IconRoute /><span>Plan</span></NavLink>
        <NavLink to="/journeys"><IconBookmark /><span>My journeys</span></NavLink>
        <NavLink to="/explore"><IconCompass /><span>Explore</span></NavLink>
        <NavLink to="/settings"><IconGear /><span>Settings</span></NavLink>
      </nav>

      <AriPanel />
    </>
  );
}

export { IconCode };
