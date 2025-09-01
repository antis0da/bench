// eslint.config.mjs
import js from "@eslint/js";
import globals from "globals";
import unicorn from "eslint-plugin-unicorn";
import eslintConfigPrettier from "eslint-config-prettier";

import tseslint from "typescript-eslint";
import jsonc from "eslint-plugin-jsonc";
import jsoncParser from "jsonc-eslint-parser";
import yml from "eslint-plugin-yml";
import yamlParser from "yaml-eslint-parser";

/** @type {import('eslint').Linter.FlatConfig[]} */
export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.pnpm-store/**",
      "**/*.min.js",
      "grafana/**",
      "prometheus/**",
      "projects/**/k6/results/**",
      "projects/**/k6/artifacts/**",
      "**/*.zip",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.es2024, ...globals.browser, ...globals.node },
    },
    plugins: { unicorn },
    rules: {
      ...js.configs.recommended.rules,
      ...unicorn.configs.recommended.rules,
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "prefer-const": ["error", { destructuring: "all" }],
      eqeqeq: ["error", "smart"],
      curly: ["error", "all"],
      "unicorn/filename-case": ["error", { case: "kebabCase" }],
      "unicorn/no-null": "off",
      "unicorn/no-anonymous-default-export": "off",
      "unicorn/prevent-abbreviations": ["error", { checkFilenames: false }],
    },
  },
  {
    files: ["**/*.ts"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        project: ["./tsconfig.eslint.json"],
      },
      globals: {
        ...globals.es2024,
        __ENV: "readonly",
        __VU: "readonly",
        __ITER: "readonly",
        open: "readonly",
      },
    },
    plugins: { unicorn },
    rules: {
      ...tseslint.configs.recommended.rules,
      ...unicorn.configs.recommended.rules,
      "unicorn/no-anonymous-default-export": "off",
    },
  },
  {
    files: ["**/*.json", "**/*.jsonc", "**/*.json5"],
    languageOptions: { parser: jsoncParser },
    plugins: { jsonc },
    rules: { ...jsonc.configs["recommended-with-json"].rules },
  },
  {
    files: ["**/*.{yml,yaml}"],
    languageOptions: { parser: yamlParser },
    plugins: { yml },
    rules: { ...yml.configs.recommended.rules },
  },
  eslintConfigPrettier,
];
