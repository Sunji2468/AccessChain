import { Link } from "react-router-dom";

export default function Saved() {
  return (
    <div className="wrap section">
      <p className="hand" aria-hidden="true">saved for later</p>
      <h1>Saved destinations</h1>
      <p>Nothing is saved on this device yet. Saving arrives with the next design step, and it will stay in this browser.</p>
      <p><Link className="btn" to="/home">Back to home</Link></p>
    </div>
  );
}
