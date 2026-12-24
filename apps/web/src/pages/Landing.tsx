import { Link, useNavigate } from "react-router-dom";
import { AriCompanion } from "../components/AriCompanion";
import { DestinationSearch } from "../components/DestinationSearch";
import { IconExternal } from "../components/icons";
import { LastMetersDemo } from "../components/LastMetersDemo";
import { TravelScene } from "../components/TravelScene";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";

const STEPS = [
  { title: "Tell us the trip", text: "Where, when, and what you need. Needs you cannot skip stay separate from ones you would like.", icon: "M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12zm0-9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" },
  { title: "Ari's team gathers evidence", text: "Specialist agents read transit data and venue pages in your browser. You can see each step they take.", icon: "M4 6h16M4 12h10M4 18h7M17 15l3 3-3 3" },
  { title: "Fixed rules decide", text: "The result comes from rules, not a language model. Anything missing stays marked unverified.", icon: "M12 3v18M5 7h14M7 7l-3 7a3 3 0 006 0L7 7zm10 0l-3 7a3 3 0 006 0l-3-7z" },
  { title: "You see what you can use", text: "Every segment, entrance and source, with the time it was read. Never a guarantee.", icon: "M5 12.5l4.5 4.5L19 7.5" },
];

export default function Landing() {
  const coverage = useCoverage();
  const { applySample } = usePlanner();
  const navigate = useNavigate();
  const openSample = (id: string) => {
    if (coverage.status === "ready") applySample(id, coverage.coverage);
    navigate("/plan");
  };

  return (
    <>
      <section className="lp-hero wrap" aria-labelledby="hero-title">
        <div className="lp-copy">
          <p className="hand" aria-hidden="true">travel with a friendly otter</p>
          <h1 id="hero-title">An accessible destination starts with an accessible journey.</h1>
          <p className="lead">See what is accessible, what might stop you, and which entrance you can actually use before leaving home.</p>
          <DestinationSearch />
          <div className="btn-row">
            <button type="button" className="btn secondary" onClick={() => openSample("sample-inwood")}>Explore a demonstration journey</button>
            <span className="small muted lp-noacct">No account needed.</span>
          </div>
        </div>
        <div className="lp-scene">
          <TravelScene />
          <div className="lp-ari">
            <AriCompanion context="the AccessChain home page" message="Hi, I'm Ari. I check every step of a trip, right up to the door." size={104} compact />
          </div>
        </div>
      </section>

      <section className="lp-band" aria-labelledby="l100-landing-title">
        <div className="wrap">
          <p className="hand" aria-hidden="true">the part most apps skip</p>
          <h2 id="l100-landing-title">The Last 100 Meters</h2>
          <p className="lead-sm">A building can be called accessible while its main entrance has stairs, a side door is closed, or a door needs someone to let you in. AccessChain looks at each entrance on its own.</p>
          <LastMetersDemo />
          <div className="btn-row lm-cta">
            <button type="button" className="btn" onClick={() => openSample("sample-inwood")}>See a real museum</button>
            <span className="small muted">The American Museum of Natural History, from its own published map.</span>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="wrap lp-how" aria-labelledby="how-title">
        <p className="hand" aria-hidden="true">how it works</p>
        <h2 id="how-title">From a question to a sourced answer</h2>
        <ol className="trail">
          {STEPS.map((s) => (
            <li key={s.title}>
              <span className="trail-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon} /></svg></span>
              <h3>{s.title}</h3>
              <p className="small">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="lp-why wrap" aria-labelledby="research-title">
        <h2 id="research-title" className="visually-hidden">Why it matters</h2>
        <p className="stat"><strong>18.6 million</strong> Americans aged 5 and older reported a travel-limiting disability in 2022.</p>
        <p className="small muted">
          Source: U.S. Bureau of Transportation Statistics, <a href="https://www.bts.gov/travel-patterns-with-disabilities">Travel Patterns of American Adults with Disabilities <IconExternal width={14} height={14} style={{ verticalAlign: "-2px" }} /></a>, 2022 National Household Travel Survey, self-reported. AccessChain has not been tested with travelers and makes no claim about real-world outcomes.
        </p>
      </section>

      <section className="wrap lp-cta" aria-labelledby="cta-title">
        <h2 id="cta-title">Start with a trip you know</h2>
        <div className="btn-row">
          <Link className="btn" to="/home">Open my home</Link>
          <Link className="btn secondary" to="/plan">Plan my journey</Link>
        </div>
      </section>
    </>
  );
}
