import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "~": `${import.meta.dirname}/src` } },
  test: {
    include: ["tests/**/*.test.ts"],
    env: {
      DATABASE_URL: "file:.data/test.db",
      NEXTAUTH_URL: "http://localhost:3000",
      NEXTAUTH_SECRET: "only-for-tests",
      CRON_SECRET: "only-for-tests",
    },
  },
});
