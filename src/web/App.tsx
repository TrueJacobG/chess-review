import { Route, Routes } from "react-router";
import { HomePage } from "./pages/HomePage.tsx";
import { PastePage } from "./pages/PastePage.tsx";
import { PlayerPage } from "./pages/PlayerPage.tsx";
import { ReviewPage } from "./pages/ReviewPage.tsx";
import { StatsPage } from "./pages/StatsPage.tsx";

export const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/paste" element={<PastePage />} />
    <Route path="/p/:username" element={<PlayerPage />} />
    <Route path="/p/:username/stats" element={<StatsPage />} />
    <Route path="/p/:username/games/:uuid" element={<ReviewPage />} />
  </Routes>
);
