import { Link } from "react-router-dom";
import { AriCompanion } from "../components/AriCompanion";
import { CityJourney } from "../components/CityJourney";
import { IconExternal } from "../components/icons";
import { OutageDemo } from "../components/OutageDemo";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";
import { useNavigate } from "react-router-dom";

const STOPS = [
  { title: "Describe the trip", text: "Start, destination, times and what you need. Essential needs are kept apart from preferences. No medical details are asked." },
  { title: "Agents gather evidence", text: "Specialist agents run in your browser through the open agentic web runtime. They read stations, transit data and venue pages through registered tools." },
  { title: "Fixed rules decide", text: "A deterministic engine, not a language model, turns the evidence into a condition for every segment and for the whole journey." },
  { title: "You see the sources", text: "Every condition links to its source, its age and its provenance. Conflicts are shown side by side and nothing is rounded into a score." },
];

export default function Landing() {
  const coverage = useCoverage();
  const { applySample } = usePlanner();
  const navigate = useNavigate();

  function trySample() {
    if (coverage.status === "ready" && coverage.coverage.samples[0]) {
      applySample(coverage.coverage.samples[0].id, coverage.coverage);
    }
    navigate("/plan");
  }

  return (
    <>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">Journey accessibility, checked end to end</p>
          <h1 id="hero-title">Your destination is accessible. Is your journey?</h1>
          <p className="lead">
            A step-free entrance does not help if the elevator to the platform is out of service. AccessChain checks every essential part of a trip,
            from leaving home to the return, and shows exactly what the evidence supports, what it contradicts and what nobody has verified.
          </p>
          <div className="btn-row">
            <Link className="btn" to="/plan">Plan my journey</Link>
            <button type="button" className="btn secondary" onClick={trySample}>Explore a sample journey</button>
          </div>
        </div>
        <div className="hero-scene">
          <div className="scene-ari">
            <AriCompanion context="the AccessChain home page" message="Hi, I'm Ari. I look at every step of a trip, not just where it ends." size={132} />
          </div>
          <figure className="scene-art">
            <CityJourney />
            <figcaption className="small muted">Illustration. The dashed line shows how the parts of a trip depend on each other. It is not a map or a verified route.</figcaption>
          </figure>
        </div>
      </section>

      <section className="section band" aria-labelledby="problem-title">
        <div className="wrap">
          <p className="eyebrow">The problem, shown</p>
          <h2 id="problem-title">One elevator can change the whole trip</h2>
          <p>
            This example uses made-up evidence. Report an outage and watch the engine re-evaluate the journey. Then look at the alternative: it is
            checked on its own evidence rather than assumed to work.
          </p>
          <OutageDemo />
        </div>
      </section>

      <section id="how-it-works" className="section wrap" aria-labelledby="how-title">
        <p className="eyebrow">How it works</p>
        <h2 id="how-title">From a question to a sourced answer</h2>
        <ol className="stops">
          {STOPS.map((s) => (
            <li key={s.title}>
              <span className="dot" aria-hidden="true" />
              <h3>{s.title}</h3>
              <p className="small">{s.text}</p>
            </li>
          ))}
        </ol>
        <p className="callout">AccessChain never says a journey is guaranteed, safe or fully accessible. Conditions change, so every answer shows when its evidence was recorded.</p>
      </section>

      <section className="section band" aria-labelledby="research-title">
        <div className="wrap research">
          <div>
            <p className="eyebrow">Why it matters</p>
            <h2 id="research-title">Travel limits are common</h2>
          </div>
          <div>
            <p className="stat"><strong>18.6 million</strong> Americans aged 5 and older, 6.1 percent of that age group, reported a travel-limiting disability in 2022.</p>
            <p className="small muted">
              Source: U.S. Bureau of Transportation Statistics,{" "}
              <a href="https://www.bts.gov/travel-patterns-with-disabilities">Travel Patterns of American Adults with Disabilities <IconExternal width={14} height={14} style={{ verticalAlign: "-2px" }} /></a>,
              based on the 2022 National Household Travel Survey. The figure counts people who self-reported a condition that makes it difficult to travel outside the home.
              AccessChain has not been tested with travelers and makes no claim about real-world outcomes.
            </p>
          </div>
        </div>
      </section>

      <section className="section wrap cta" aria-labelledby="cta-title">
        <h2 id="cta-title">Start with a journey you know</h2>
        <p>Coverage is a curated set of New York City journeys. No account is needed.</p>
        <div className="btn-row">
          <Link className="btn" to="/plan">Plan my journey</Link>
          <Link className="btn secondary" to="/developers">Read the developer notes</Link>
        </div>
      </section>
    </>
  );
}
