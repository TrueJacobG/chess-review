import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { DEFAULT_SITE, siteSchema } from "../shared/player.ts";
import { pageOf, track } from "./analytics.ts";
import { ConsentBanner } from "./components/ConsentBanner.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { OpeningsPage } from "./pages/OpeningsPage.tsx";
import { PastePage } from "./pages/PastePage.tsx";
import { PlayerPage } from "./pages/PlayerPage.tsx";
import { PuzzlesPage } from "./pages/PuzzlesPage.tsx";
import { ReviewPage } from "./pages/ReviewPage.tsx";
import { StatsPage } from "./pages/StatsPage.tsx";

const LegacyPlayer = () => {
  const { pathname, search } = useLocation();
  const rest = pathname.replace(/^\/p\//, "");
  return <Navigate replace to={`/p/${DEFAULT_SITE}/${rest}${search}`} />;
};

const usePageViews = () => {
  const { pathname } = useLocation();
  useEffect(() => track("page_view", pageOf(pathname)), [pathname]);
};

export const AppRoutes = () => {
  usePageViews();
  return (
    <>
      <ConsentBanner />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/paste" element={<PastePage />} />
        {siteSchema.options.flatMap((site) => [
          <Route
            key={site}
            path={`/p/${site}/:username`}
            element={<PlayerPage site={site} />}
          />,
          <Route
            key={`${site}-stats`}
            path={`/p/${site}/:username/stats`}
            element={<StatsPage site={site} />}
          />,
          <Route
            key={`${site}-openings`}
            path={`/p/${site}/:username/openings`}
            element={<OpeningsPage site={site} />}
          />,
          <Route
            key={`${site}-puzzles`}
            path={`/p/${site}/:username/puzzles`}
            element={<PuzzlesPage site={site} />}
          />,
          <Route
            key={`${site}-game`}
            path={`/p/${site}/:username/games/:uuid`}
            element={<ReviewPage site={site} />}
          />,
        ])}
        <Route path="/p/:username" element={<LegacyPlayer />} />
        <Route path="/p/:username/stats" element={<LegacyPlayer />} />
        <Route path="/p/:username/games/:uuid" element={<LegacyPlayer />} />
      </Routes>
    </>
  );
};
