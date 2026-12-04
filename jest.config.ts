import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  coverageProvider: "v8",
  // Components run in jsdom; server-side tests opt into node with a
  // `/** @jest-environment node */` docblock at the top of the file.
  testEnvironment: "jsdom",
  setupFiles: ["<rootDir>/test/setup-env.ts"],
  setupFilesAfterEnv: ["<rootDir>/test/setup-dom.ts"],
  moduleNameMapper: {
    // `server-only` throws outside a React Server bundle; it's a no-op under test.
    "^server-only$": "<rootDir>/test/mocks/empty.ts",
    "^@/(.*)$": "<rootDir>/$1",
  },
  testPathIgnorePatterns: ["/node_modules/", "/.next/"],
  collectCoverageFrom: [
    "lib/**/*.{ts,tsx}",
    "store/**/*.{ts,tsx}",
    "services/**/*.{ts,tsx}",
    "components/**/*.{ts,tsx}",
    "app/api/**/*.ts",
    "!lib/generated/**",
  ],
};

// next/jest builds its config asynchronously; extend it so ESM-only packages get transformed.
const ESM_PACKAGES = ["jose"];

export default async function jestConfig(): Promise<Config> {
  const resolved = await createJestConfig(config)();
  return {
    ...resolved,
    transformIgnorePatterns: [
      `/node_modules/(?!(${ESM_PACKAGES.join("|")})/)`,
      "^.+\\.module\\.(css|sass|scss)$",
    ],
  };
}
