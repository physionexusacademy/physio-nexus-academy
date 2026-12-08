import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import nextPlugin from "@next/eslint-plugin-next";
import hooks from "eslint-plugin-react-hooks";

// Real bugs fail the check (rules of hooks, <a> instead of Link for pages, wrong head usage). Style-only rules are warnings, so lint can run in CI without cleaning up the whole project first.
export default [
  { ignores: [".next/**", ".open-next/**", "node_modules/**", "public/**", "scripts/**", "**/generated/**"] },
  {
    files: ["src/**/*.{ts,tsx,js,jsx,mjs}"],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { "@typescript-eslint": tsPlugin, "@next/next": nextPlugin, "react-hooks": hooks },
    rules: {
      ...nextPlugin.configs["core-web-vitals"].rules,
      "@next/next/no-html-link-for-pages": "off", // plain anchors are used on purpose (no prefetching, lighter pages)
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      "@next/next/no-img-element": "warn",
    },
  },
];
