import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// Testovacie prostredie: Cloudflare zostavuje každú vetvu zvlášť a meno vetvy dáva do
// WORKERS_CI_BRANCH. Vetva iná než main sa zostaví v režime "staging" – načíta .env.staging,
// teda testovaciu databázu (basket-harmony-v2-test), a v appke ukáže štítok „Testovacie prostredie“.
// Ostrá appka (main) ostáva v bežnom režime s .env.production.
const branch = process.env.WORKERS_CI_BRANCH;
const ciMode = branch && branch !== "main" ? "staging" : undefined;

/**
 * Štýly appky (~430 kB) neblokujú prvé vykreslenie: inak telefón po ťuknutí na ikonu ukazuje čiernu obrazovku, kým ich
 * nestiahne a nespracuje (po každej novej verzii zo siete), a úvodná animácia (#splash v index.html) sa ukáže až potom.
 * Odkaz na štýly sa zmení na preload – po načítaní sa zapnú a úvod zmizne (index.html čaká na udalosť bh-css).
 */
const asyncCss: Plugin = {
  name: "bh-async-css",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (html) =>
      html.replace(
        /<link rel="stylesheet" crossorigin href="([^"]+\.css)">/g,
        `<link rel="preload" as="style" crossorigin href="$1" onload="this.onload=null;this.rel='stylesheet';window.bhCss=1;window.dispatchEvent(new Event('bh-css'))"><noscript><link rel="stylesheet" crossorigin href="$1"></noscript>`,
      ),
  },
};

export default defineConfig({
  mode: ciMode,
  plugins: [react(), tailwindcss(), asyncCss],
  // Čas zostavenia sa ukazuje na dne sekcie Viac – podľa neho vidno, či sa nová verzia už nasadila.
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    rollupOptions: {
      output: {
        // Knižnice v samostatných súboroch: pri aktualizácii aplikácie si ich
        // prehliadač nemusí sťahovať znova.
        manualChunks: {
          // react-dom/client je samostatný vstup balíka (~180 kB) – bez neho ostal v hlavnom súbore, ktorý sa mení
          // pri každom nasadení, a telefón si ho sťahoval znova (audit PERFORMANCE-004).
          react: ["react", "react-dom", "react-dom/client", "react-router"],
          supabase: ["@supabase/supabase-js"],
          query: ["@tanstack/react-query"],
        },
      },
    },
  },
  test: { environment: "node" },
});
