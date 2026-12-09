import { Route, Routes } from "react-router";
import { GamesPage } from "./pages/GamesPage.tsx";
import { ReviewPage } from "./pages/ReviewPage.tsx";

export const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<GamesPage />} />
    <Route path="/games/:uuid" element={<ReviewPage />} />
  </Routes>
);
