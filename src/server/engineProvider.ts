import type { Engine, EngineError } from "../engine/types.ts";
import type { Result } from "../result.ts";

export type EngineProvider = {
  get(): Promise<Result<Engine, EngineError>>;
  reset(): void;
};

export const createEngineProvider = (
  start: () => Promise<Result<Engine, EngineError>>,
): EngineProvider => {
  let current: Promise<Result<Engine, EngineError>> | null = null;

  const discard = () => {
    const previous = current;
    current = null;
    previous?.then((result) => {
      if (result.ok) result.value.close();
    });
  };

  return {
    get: async () => {
      current ??= start();
      const result = await current;
      if (!result.ok) current = null;
      return result;
    },
    reset: discard,
  };
};
