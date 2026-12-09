import { describe, expect, it } from "vitest";
import type { Engine, EngineError } from "../engine/types.ts";
import { err, ok, type Result } from "../result.ts";
import { createEngineProvider } from "./engineProvider.ts";

const makeEngine = () => {
  const state = { closed: false };
  const engine: Engine = {
    name: "Fake",
    analyze: async () => ok({ lines: [] }),
    close: () => {
      state.closed = true;
    },
  };
  return { engine, state };
};

describe("engine provider", () => {
  it("starts the engine once and shares it", async () => {
    const { engine } = makeEngine();
    let starts = 0;
    const provider = createEngineProvider(async () => {
      starts += 1;
      return ok(engine);
    });

    await Promise.all([provider.get(), provider.get()]);
    await provider.get();

    expect(starts).toBe(1);
  });

  it("tries again after a failed start", async () => {
    const { engine } = makeEngine();
    const outcomes: Result<Engine, EngineError>[] = [err("not-found"), ok(engine)];
    const provider = createEngineProvider(
      async () => outcomes.shift() ?? err("not-found"),
    );

    const first = await provider.get();
    const second = await provider.get();

    expect(first).toEqual({ ok: false, error: "not-found" });
    expect(second.ok).toBe(true);
  });

  it("closes the engine and starts a fresh one after a reset", async () => {
    const first = makeEngine();
    const second = makeEngine();
    const engines = [first.engine, second.engine];
    const provider = createEngineProvider(async () => {
      const next = engines.shift();
      return next ? ok(next) : err("not-found");
    });

    await provider.get();
    provider.reset();
    const again = await provider.get();

    expect(first.state.closed).toBe(true);
    expect(again).toEqual({ ok: true, value: second.engine });
  });
});
