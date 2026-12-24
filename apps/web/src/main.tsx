import "@fontsource-variable/fraunces";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/caveat/600.css";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/travel.css";
import App from "./App";
import { applySettings, loadSettings } from "./state/settings";

// Apply stored display settings before the first render to avoid a flash of the wrong theme.
applySettings(loadSettings());
createRoot(document.getElementById("root")!).render(<App />);
