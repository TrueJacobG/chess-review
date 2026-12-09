import { useEffect } from "react";

export const usePlyKeys = (
  count: number,
  setPly: (update: (ply: number) => number) => void,
) =>
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") setPly((current) => Math.max(0, current - 1));
      if (event.key === "ArrowRight") setPly((current) => Math.min(count, current + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, setPly]);
