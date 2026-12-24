import { Link } from "react-router-dom";
import { Ari, ARI_DESCRIPTION } from "../components/Ari";
import { useAriState } from "../components/AriCompanion";
import { DestinationSearch } from "../components/DestinationSearch";
import { IconExternal } from "../components/icons";
import { LastMetersDemo } from "../components/LastMetersDemo";
import { MapPreview } from "../components/MapPreview";
import photos from "../data/photos.json";
import { useAri } from "../state/ari";
import { useSettings } from "../state/settings";
const STEPS = [
  { title: "Tell us the trip", text: "Where, when, and what you need. Needs you cannot skip stay separate from ones you would like.", icon: "M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12zm0-9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" },
  { title: "Agents gather evidence", text: "Specialist agents read transit data and venue pages in your browser. You can see each step they take.", icon: "M4 6h16M4 12h10M4 18h7M17 15l3 3-3 3" },
  { title: "Fixed rules decide", text: "The result comes from rules, not a language model. Anything missing stays marked unverified.", icon: "M12 3v18M5 7h14M7 7l-3 7a3 3 0 006 0L7 7zm10 0l-3 7a3 3 0 006 0l-3-7z" },
  { title: "You see what you can use", text: "Every segment, entrance and source, with the time it was read. Never a guarantee.", icon: "M5 12.5l4.5 4.5L19 7.5" },
];
function AriCard() {
  const { settings } = useSettings();
  const { openPanel } = useAri();
  const state = useAriState();
  if (settings.ari === "off") return null;
  return (
    <button type="button" className="ari-card" onClick={() => openPanel("the AccessChain home page")} aria-label={`Meet Ari, your travel companion. ${ARI_DESCRIPTION[state]}.`}>
      <Ari state={state} size={64} />
      <span className="ari-card-text">Meet Ari, your travel companion.</span>
      <span className="ari-card-arrow" aria-hidden="true">→</span>
    </button>
  );
}
export default function Landing() {
  const hero = photos.hero;
  const card = photos.bbg;
  return (
    <>
      <section className="lp-hero" aria-labelledby="hero-title">
        <div className="lp-hero-copy">
          <h1 id="hero-title">A better way to get <span className="lp-underline">there.</span></h1>
          <p className="lp-support">Plan around your access needs. Check entrances before you go.</p>
          <DestinationSearch hero />
          <p className="lp-sub"><Link to="/explore" className="lp-textlink">Explore supported places</Link></p>
        </div>
        <div className="lp-hero-media">
          <div className="lp-hero-photo">
            <img src={`${import.meta.env.BASE_URL}photos/${hero.file}`} alt={hero.alt} fetchPriority="high" />
            <AriCard />
          </div>
          <p className="lp-credit">
            Illustrative photo, not an assessed place. Photo: <a href={hero.source}>{hero.author}, public domain <IconExternal width={11} height={11} style={{ verticalAlign: "-1px" }} /></a>
          </p>
        </div>
      </section>

      <section className="wrap lp-know" aria-labelledby="know-title">
        <h2 id="know-title">Good to know before you go</h2>
        <div className="lp-cards">
          <article className="lp-card lp-card-map">
            <MapPreview />
            <div className="lp-card-body">
              <h3>Entrance information</h3>
              <p className="small muted">See where documented entrances are. Restrictions, sources and dates are on each results page.</p>
              <Link className="lp-textlink" to="/explore?venue=amnh">Check details <span aria-hidden="true">→</span></Link>
            </div>
          </article>
          <article className="lp-card lp-card-photo">
            <img src={`${import.meta.env.BASE_URL}photos/${card.file}`} alt={card.alt} loading="lazy" decoding="async" />
            <div className="lp-card-body">
              <h3>Plan around your access needs</h3>
              <p className="small muted">Choose what you must have and what you would like. They are kept separate.</p>
              <Link className="lp-textlink" to="/preferences">Set your needs <span aria-hidden="true">→</span></Link>
              <p className="small muted lp-photo-credit">Illustrative photo, not an assessed place. <a href={card.source}>{card.author}, {card.license}</a></p>
            </div>
          </article>
        </div>
      </section>

      <section className="lp-band" aria-labelledby="l100-landing-title">
        <div className="wrap">
          <p className="eyebrow">The last 100 meters</p>
          <h2 id="l100-landing-title">Which entrance can you actually use?</h2>
          <p className="lead-sm">A building can be called accessible while its main entrance has stairs, a side door is closed, or a door needs someone to let you in. AccessChain looks at each entrance on its own.</p>
          <LastMetersDemo />
        </div>
      </section>

      <section id="how-it-works" className="wrap lp-how" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="steps4">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon} /></svg></span>
              <span className="step-n">Step {i + 1}</span>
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
          <Link className="btn" to="/plan">Plan my journey</Link>
          <Link className="btn secondary" to="/home">Open my home</Link>
        </div>
      </section>
    </>
  );
}
