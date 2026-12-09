import { Route, Routes } from "react-router";
import { GamesPage } from "./pages/GamesPage.tsx";
import { ReviewPage } from "./pages/ReviewPage.tsx";
import { StatsPage } from "./pages/StatsPage.tsx";

export const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<GamesPage />} />
    <Route path="/stats" element={<StatsPage />} />
    <Route path="/games/:uuid" element={<ReviewPage />} />
  </Routes>
);
