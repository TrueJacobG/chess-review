import type { FastifyReply } from "fastify";

export const sendProblem = (
  reply: FastifyReply,
  status: number,
  code: string,
  title: string,
) =>
  reply
    .code(status)
    .type("application/problem+json")
    .send({ type: `urn:chess-review:${code}`, title, status });
