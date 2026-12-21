import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Print production files and their generator scripts (not part of the website).
    "print/**",
    // Separate Next.js app (Meta ads landing page + ad renders), built on its own.
    "landing/**",
    // Separate Next.js app (rental space explorer with the 3D studio), built on its own.
    "explorer/**",
  ]),
]);

export default eslintConfig;
