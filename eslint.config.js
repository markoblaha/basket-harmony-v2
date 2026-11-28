// Kontrola kódu (audit N-2, 28. 11. 2026): chyby v hookoch Reactu, prístupnosť (jsx-a11y) a TypeScript.
// Zatiaľ len hlásenie – `npm run lint` prácu nezastaví; pravidlá sa sprísnia, keď sa zistenia opravia.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "public", "prototyp", "tools", "testy", "supabase/functions", "src/lib/database.types.ts", "src/mockup/icons*.ts", "src/mockup/catalog.ts"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    rules: {
      // Klasické pravidlá hookov. Nové pravidlá „React Compiler“ (refs, set-state-in-effect, purity…) sú vypnuté –
      // projekt kompilátor nepoužíva a hlásili by ~160 vzorov, ktoré tu fungujú správne.
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      ...jsxA11y.flatConfigs.recommended.rules,
      "no-irregular-whitespace": ["error", { skipStrings: true, skipComments: true, skipRegExps: true, skipTemplates: true, skipJSXText: true }],
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
);
