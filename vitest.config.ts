import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The suite never downloads jars: the tests that need one build it. See downloadMavenJar.
    env: { KIROGRAPH_NO_JAR_FETCH: "1" },
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "test/**/mock/**",
      // Grammar sources downloaded by scripts/grammars.mjs: third-party code, never run
      "grammars/.sources/**",
    ],
  },
});
