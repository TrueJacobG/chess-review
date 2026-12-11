import { type AppConfig, appConfigSchema } from "../shared/api.ts";

let mode: AppConfig["mode"] = "local";

export const isHosted = () => mode === "hosted";

export const setMode = (next: AppConfig["mode"]) => {
  mode = next;
};

export const loadMode = async () => {
  const response = await fetch(new URL("/api/config", window.location.origin)).catch(
    () => null,
  );
  const parsed = appConfigSchema.safeParse(await response?.json().catch(() => null));
  setMode(parsed.success ? parsed.data.mode : "local");
};
