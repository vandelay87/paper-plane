import { base, react, typeAware, vitest } from "@akli-dev/oxlint-config";
import { defineConfig } from "oxlint";

// These are "implementation-approximated" by the ECMAScript spec, so engines
// may disagree in the last bit and the browser and Lambda would simulate
// different flights. Use core's own deterministic-math.ts instead.
const engineDependentMath = [
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "atan2",
  "sinh",
  "cosh",
  "tanh",
  "asinh",
  "acosh",
  "atanh",
  "exp",
  "expm1",
  "log",
  "log1p",
  "log2",
  "log10",
  "pow",
  "sqrt",
  "cbrt",
  "hypot",
];

export default defineConfig({
  extends: [base, typeAware, vitest],
  plugins: [],
  // Overrides can't hold settings, so the react layer's sit here.
  settings: react.settings,
  jsPlugins: [{ name: "eslint-js", specifier: "oxlint-plugin-eslint" }],
  overrides: [
    {
      // Config files run in Node. A bare "*.ts" would match at any depth and
      // give core the Node globals it must not use.
      files: ["oxlint.config.ts", "packages/*/*.config.ts"],
      env: { node: true },
    },
    {
      // Core is pure TypeScript that must run identically in the browser and
      // in Lambda: no browser or Node globals. Its tsconfig enforces the same.
      files: ["packages/core/src/**/*.ts"],
      env: { "shared-node-browser": true },
      rules: {
        "no-undef": "error",
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                // Oxlint needs the subpaths spelled out: "node:*" alone lets
                // node:fs/promises through.
                group: ["node:*", "node:*/**", "react", "react/**", "react-dom", "react-dom/**"],
                message: "core must have no DOM, React or Node-specific dependencies.",
              },
            ],
          },
        ],
        "no-restricted-properties": [
          "error",
          ...engineDependentMath.map((property) => ({
            object: "Math",
            property,
            message:
              "Math transcendental functions differ across engines; use the deterministic helpers in core/src/deterministic-math.ts.",
          })),
        ],
        "eslint-js/no-restricted-syntax": [
          "error",
          {
            selector: 'BinaryExpression[operator="**"]',
            message:
              "** differs across engines for non-integer results; multiply, or use core/src/deterministic-math.ts.",
          },
          {
            selector: 'AssignmentExpression[operator="**="]',
            message:
              "**= differs across engines for non-integer results; multiply, or use core/src/deterministic-math.ts.",
          },
        ],
      },
    },
    {
      // Tests may compare against the built-in maths.
      files: ["packages/core/src/**/*.test.ts"],
      rules: {
        "no-restricted-properties": "off",
        "eslint-js/no-restricted-syntax": "off",
      },
    },
    {
      // List only the layer's own plugins: repeating the other layers' here
      // turns off the react rules that come from the categories, like jsx-key.
      files: ["packages/web/**/*.{ts,tsx}"],
      plugins: react.plugins,
      rules: react.rules,
    },
    {
      files: ["packages/web/{src,tests}/**/*.{ts,tsx}"],
      env: { browser: true },
    },
    {
      files: ["packages/web/tests/setup.ts"],
      rules: {
        "import/no-unassigned-import": ["error", { allow: ["@testing-library/jest-dom/vitest"] }],
      },
    },
  ],
});
