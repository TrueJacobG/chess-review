import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

describe("loadConfig hosted mode", () => {
  it("runs locally on the loopback address by default", () => {
    const result = loadConfig({ env: {}, flags: {} });

    expect(result).toMatchObject({
      ok: true,
      value: { mode: "local", host: "127.0.0.1" },
    });
  });

  it("turns on hosted mode and lets it bind to every interface", () => {
    const result = loadConfig({
      env: { CHESS_REVIEW_MODE: "hosted", CHESS_REVIEW_HOST: "0.0.0.0" },
      flags: {},
    });

    expect(result).toMatchObject({
      ok: true,
      value: { mode: "hosted", host: "0.0.0.0" },
    });
  });

  it("rejects an unknown mode", () => {
    const result = loadConfig({ env: { CHESS_REVIEW_MODE: "cloud" }, flags: {} });

    expect(result).toEqual({
      ok: false,
      error: ['mode must be "local" or "hosted", got "cloud"'],
    });
  });

  it("refuses another host outside hosted mode, because local mode has no device separation", () => {
    const result = loadConfig({ env: { CHESS_REVIEW_HOST: "0.0.0.0" }, flags: {} });

    expect(result).toEqual({
      ok: false,
      error: ["host can only change with CHESS_REVIEW_MODE=hosted"],
    });
  });
});
