import { useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { installPageObject } from "./agent/bridge";
import { Layout } from "./components/Layout";
import Developers from "./pages/Developers";
import Explore from "./pages/Explore";
import Home from "./pages/Home";
import Journeys from "./pages/Journeys";
import Saved from "./pages/Saved";
import Landing from "./pages/Landing";
import Plan from "./pages/Plan";
import Journey from "./pages/Journey";
import Evidence from "./pages/Evidence";
import SettingsPage from "./pages/Settings";
import { AriProvider } from "./state/ari";
import { AssessmentProvider } from "./state/assessment";
import { FixturesProvider } from "./state/fixtures";
import { CoverageProvider, useCoverage } from "./state/coverage";
import { PlannerProvider } from "./state/planner";
import { SettingsProvider } from "./state/settings";

function PageObjectInstaller() {
  const coverage = useCoverage();
  useEffect(() => {
    if (coverage.status === "ready") installPageObject(coverage.coverage);
  }, [coverage]);
  return null;
}

export default function App() {
  return (
    <SettingsProvider>
      <CoverageProvider>
        <PlannerProvider>
          <FixturesProvider>
          <AssessmentProvider>
          <AriProvider>
            <PageObjectInstaller />
            <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Landing />} />
                  <Route path="home" element={<Home />} />
                  <Route path="saved" element={<Saved />} />
                  <Route path="plan" element={<Plan />} />
                  <Route path="journey/current" element={<Journey />} />
                  <Route path="journey/current/evidence" element={<Evidence />} />
                  <Route path="journeys" element={<Journeys />} />
                  <Route path="explore" element={<Explore />} />
                  <Route path="developers" element={<Developers />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="*" element={<div className="wrap section"><h1>Page not found</h1></div>} />
                </Route>
              </Routes>
            </BrowserRouter>
          </AriProvider>
          </AssessmentProvider>
          </FixturesProvider>
        </PlannerProvider>
      </CoverageProvider>
    </SettingsProvider>
  );
}
