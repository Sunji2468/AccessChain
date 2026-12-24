import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { installPageObject } from "./agent/bridge";
import { Layout } from "./components/Layout";
import Developers from "./pages/Developers";
import Explore from "./pages/Explore";
import Home from "./pages/Home";
import Journeys from "./pages/Journeys";
import Saved from "./pages/Saved";
import Landing from "./pages/Landing";
import EntrancePage from "./pages/EntrancePage";
import Plan from "./pages/Plan";
import Preferences from "./pages/Preferences";
import Journey from "./pages/Journey";
import Evidence from "./pages/Evidence";
import SettingsPage from "./pages/Settings";
import { AriProvider } from "./state/ari";
import { AssessmentProvider } from "./state/assessment";
import { FixturesProvider } from "./state/fixtures";
import { CoverageProvider, useCoverage } from "./state/coverage";
import { PlannerProvider, usePlanner } from "./state/planner";
import { SavedProvider } from "./state/saved";
import { ProfilesProvider, useProfiles } from "./state/profiles";
import { SettingsProvider } from "./state/settings";

function PageObjectInstaller() {
  const coverage = useCoverage();
  useEffect(() => {
    if (coverage.status === "ready") installPageObject(coverage.coverage);
  }, [coverage]);
  return null;
}

/** Starts a visit with the traveler's chosen default profile, once, and only if they have not chosen needs yet. */
function DefaultProfileApplier() {
  const { profiles, defaultId } = useProfiles();
  const { draft, applyRequirements } = usePlanner();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) return;
    setDone(true);
    const p = profiles.find((x) => x.id === defaultId);
    if (p && !draft.requirements.some((r) => r.included)) applyRequirements(p.requirements, p.avoidEntranceKinds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function App() {
  return (
    <SettingsProvider>
      <CoverageProvider>
        <PlannerProvider>
          <ProfilesProvider>
          <DefaultProfileApplier />
          <FixturesProvider>
          <SavedProvider>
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
                  <Route path="preferences" element={<Preferences />} />
                  <Route path="journey/current" element={<Journey />} />
                  <Route path="journey/current/evidence" element={<Evidence />} />
                  <Route path="journeys" element={<Journeys />} />
                  <Route path="explore" element={<Explore />} />
                  <Route path="entrances/:venue/:entrance" element={<EntrancePage />} />
                  <Route path="developers" element={<Developers />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="*" element={<div className="wrap section"><h1>Page not found</h1></div>} />
                </Route>
              </Routes>
            </BrowserRouter>
          </AriProvider>
          </AssessmentProvider>
          </SavedProvider>
          </FixturesProvider>
          </ProfilesProvider>
        </PlannerProvider>
      </CoverageProvider>
    </SettingsProvider>
  );
}
