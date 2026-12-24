import "@fontsource-variable/plus-jakarta-sans";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/design.css";
import "./styles/landing.css";
import "./styles/pages.css";
import App from "./App";
import { applySettings, loadSettings } from "./state/settings";

// Apply stored display settings before the first render to avoid a flash of the wrong theme.
applySettings(loadSettings());
createRoot(document.getElementById("root")!).render(<App />);
