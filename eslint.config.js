import js from '@eslint/js'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import tsParser from '@typescript-eslint/parser'
import vitest from '@vitest/eslint-plugin'
import prettier from 'eslint-config-prettier'
import importPlugin from 'eslint-plugin-import-x'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'

const sharedRules = {
  ...js.configs.recommended.rules,
  ...prettier.rules,
  ...tsPlugin.configs.recommended.rules,
  'import/order': [
    'error',
    {
      groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
      alphabetize: { order: 'asc', caseInsensitive: true },
    },
  ],
  'func-style': ['error', 'expression'],
  'prefer-arrow-callback': 'error',
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
}

export default [
  { ignores: ['**/dist', '**/coverage'] },
  {
    files: ['**/*.{js,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      import: importPlugin,
      vitest,
    },
    settings: {
      // Core is a workspace package. Without this, import/order classifies it
      // as external or not depending on whether core's dist/ has been built.
      'import-x/internal-regex': '^@akli-dev/paper-plane$',
    },
    rules: sharedRules,
  },
  {
    // Config files run in Node.
    files: ['*.js', 'packages/*/*.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Core is pure TypeScript that must run identically in the browser and
    // in Lambda: no browser or Node globals. Its tsconfig enforces the same.
    files: ['packages/core/src/**/*.ts'],
    languageOptions: { globals: globals['shared-node-browser'] },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', 'react', 'react-dom', 'react/*'],
              message:
                'core must have no DOM, React or Node-specific dependencies.',
            },
          ],
        },
      ],
      // These are "implementation-approximated" by the ECMAScript spec, so
      // engines may disagree in the last bit and the browser and Lambda
      // would simulate different flights. Use core's own deterministic-math.ts instead.
      'no-restricted-properties': [
        'error',
        ...[
          'sin',
          'cos',
          'tan',
          'asin',
          'acos',
          'atan',
          'atan2',
          'sinh',
          'cosh',
          'tanh',
          'asinh',
          'acosh',
          'atanh',
          'exp',
          'expm1',
          'log',
          'log1p',
          'log2',
          'log10',
          'pow',
          'sqrt',
          'cbrt',
          'hypot',
        ].map((property) => ({
          object: 'Math',
          property,
          message:
            'Math transcendental functions differ across engines; use the deterministic helpers in core/src/deterministic-math.ts.',
        })),
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'BinaryExpression[operator="**"]',
          message:
            '** differs across engines for non-integer results; multiply, or use core/src/deterministic-math.ts.',
        },
        {
          selector: 'AssignmentExpression[operator="**="]',
          message:
            '**= differs across engines for non-integer results; multiply, or use core/src/deterministic-math.ts.',
        },
      ],
    },
  },
  {
    // Tests may compare against the built-in maths.
    files: ['packages/core/src/**/*.test.ts'],
    rules: {
      'no-restricted-properties': 'off',
      'no-restricted-syntax': 'off',
    },
  },
  {
    files: ['packages/web/**/*.{ts,tsx}'],
    ignores: ['packages/web/*.config.ts'],
    languageOptions: { globals: globals.browser },
    settings: { react: { version: '19' } },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      'react/prop-types': 'off',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'packages/*/tests/**/*.ts'],
    rules: {
      ...vitest.configs.recommended.rules,
      'vitest/expect-expect': ['error', { assertFunctionNames: ['expect*'] }],
    },
  },
]
