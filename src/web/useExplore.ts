import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  currentFen,
  type Explore,
  engineMove,
  playerMove,
  resetExplore,
  startExplore,
  turnOf,
  undoExplore,
} from "./explore.ts";
import { evaluateQuery } from "./queries.ts";

export const useExplore = () => {
  const client = useQueryClient();
  const [explore, setExplore] = useState<Explore | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const latest = useRef<Explore | null>(null);

  const update = (next: Explore | null) => {
    latest.current = next;
    setFailure(null);
    setExplore(next);
  };

  const reply = async (state: Explore) => {
    if (turnOf(state).kind !== "engine") return;
    try {
      const evaluation = await client.fetchQuery(evaluateQuery(currentFen(state)));
      const next = evaluation.bestUci ? engineMove(state, evaluation.bestUci) : null;
      if (latest.current === state && next) update(next);
    } catch (error) {
      if (latest.current === state) setFailure(error);
    }
  };

  const play = (next: Explore | null) => {
    if (!next) return false;
    update(next);
    void reply(next);
    return true;
  };

  return {
    explore,
    failure,
    start: (fen: string, uci: string) => play(startExplore(fen, uci)),
    move: (uci: string) => (explore ? play(playerMove(explore, uci)) : false),
    undo: () => explore && update(undoExplore(explore)),
    reset: () => explore && update(resetExplore(explore)),
    retry: () => {
      if (!explore) return;
      setFailure(null);
      void reply(explore);
    },
    exit: () => update(null),
  };
};
