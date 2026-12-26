import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Live test. It spends Gemini quota, so it is separate from `npm test` and never part of `verify`. */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/fixtures/empty.ts", import.meta.url)) } },
  test: { include: ["tests/gemini/**/*.test.ts"], testTimeout: 180_000, fileParallelism: false },
});
