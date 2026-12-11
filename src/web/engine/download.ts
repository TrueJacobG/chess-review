import { useSyncExternalStore } from "react";

type Listener = () => void;

let percent: number | null = null;
let listeners: Listener[] = [];

export const setDownload = (next: number | null) => {
  percent = next;
  for (const listener of listeners) listener();
};

const subscribe = (listener: Listener) => {
  listeners = [...listeners, listener];
  return () => {
    listeners = listeners.filter((other) => other !== listener);
  };
};

export const useEngineDownload = () => useSyncExternalStore(subscribe, () => percent);
