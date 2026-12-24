import { Link, useNavigate } from "react-router-dom";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";

export default function Explore() {
  const coverage = useCoverage();
  const { applySample } = usePlanner();
  const navigate = useNavigate();
  if (coverage.status !== "ready") {
    return <div className="wrap section"><h1>Explore</h1><p role={coverage.status === "error" ? "alert" : "status"}>{coverage.status === "error" ? `Could not load the sample journeys (${coverage.message}).` : "Loading…"}</p></div>;
  }
  const cov = coverage.coverage;
  const label = (id: string) => cov.locations.find((l) => l.id === id)?.label ?? id;
  return (
    <div className="wrap section">
      <p className="eyebrow">Explore</p>
      <h1>Sample journeys in {cov.cityName}</h1>
      <p className="lead">{cov.coverage}</p>
      <ul className="sample-list">
        {cov.samples.map((s) => (
          <li key={s.id}>
            <div>
              <h2>{s.label}</h2>
              <p className="small muted">From {label(s.originId)} to {label(s.destinationId)}. Leaves {s.departTime}{s.returnTime ? `, returns ${s.returnTime}` : ""}.</p>
            </div>
            <button type="button" className="btn secondary" onClick={() => { applySample(s.id, cov); navigate("/plan"); }}>Use this journey</button>
          </li>
        ))}
      </ul>
      <p className="small muted">These are request presets. They carry no accessibility claims. Evidence is gathered and dated when you assess a journey.</p>
      <h2>Places covered</h2>
      <div className="two-col">
        <section aria-labelledby="starts"><h3 id="starts">Start areas</h3><ul>{cov.locations.filter((l) => l.role === "start").map((l) => <li key={l.id}>{l.label}</li>)}</ul></section>
        <section aria-labelledby="dests"><h3 id="dests">Destinations</h3><ul>{cov.locations.filter((l) => l.role === "destination").map((l) => <li key={l.id}>{l.label}</li>)}</ul></section>
      </div>
      <p><Link to="/plan">Plan your own journey</Link></p>
    </div>
  );
}
