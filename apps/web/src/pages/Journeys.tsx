import { Link } from "react-router-dom";

export default function Journeys() {
  return (
    <div className="wrap section">
      <p className="eyebrow">My journeys</p>
      <h1>Saved journeys</h1>
      <p>No journeys are saved on this device yet.</p>
      <p><Link className="btn" to="/plan">Plan a journey</Link></p>
    </div>
  );
}
