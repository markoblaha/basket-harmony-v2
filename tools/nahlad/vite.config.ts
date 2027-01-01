/** Zostavenie náhľadu: appka zo SRC (predvolene tento repozitár) s náhradou databázy. Pozri README.md. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const here = import.meta.dirname;
const repo = resolve(here, "../..");
const app = resolve(process.env.SRC ?? repo);
const src = resolve(app, "src");
const mock = resolve(here, "mock.ts");

/** Databáza, pamäť zariadenia a história adries sa nahradia; kód obrazoviek ostáva bez zmeny. */
const swap: Plugin = {
  name: "nahlad-swap",
  enforce: "pre",
  async resolveId(id, from) {
    if (/(^@\/lib\/|\/)supabase$/.test(id)) return mock;
    if (/(^@\/lib\/|\/)bigCache$/.test(id)) return resolve(here, "nostore.ts");
    // knižnice sa berú z tohto repozitára aj pri inej verzii kódu (worktree nemá node_modules)
    if (from?.startsWith(src) && !/^[.@/\0]|^@\//.test(id)) return this.resolve(id, resolve(here, "entry.ts"), { skipSelf: true });
    return null;
  },
  transform(code, id) {
    const f = id.split("?")[0]!;
    // Tailwind hľadá triedy od koreňa zostavenia (tools/nahlad) – ukáže sa mu na kód appky
    if (f === resolve(src, "styles.css")) return code.replace('@import "tailwindcss";', `@import "tailwindcss" source("${src}");`);
    if (!f.startsWith(src) || !/\.tsx?$/.test(f)) return;
    if (/\/components\/(navMotion|navStack|AppShell)\.tsx?$/.test(f))
      code = code
        .replace(/createBrowserHistory\(\{ window,/g, "createBrowserHistory({ window: (globalThis as any).__win,")
        .replace(/window\.(history|location)\b/g, "(globalThis as any).__win.$1")
        .replace(/^(let last(?:Path|Tab) = .*?)(?<![.\w])location\.pathname/gm, "$1(globalThis as any).__win.location.pathname");
    if (/\/legal\/LegalPage\.tsx$/.test(f)) code = code.replace(/window\.history\b/g, "(globalThis as any).__win.history");
    return code;
  },
};

/** Cesty k obrázkom („/kniha/…“) na spoločný priečinok vedľa oboch zostavení. */
const paths: Plugin = {
  name: "nahlad-paths",
  enforce: "post",
  generateBundle(_o, bundle) {
    const fix = (s: string) => s.replace(/(["'`(])\/(mk|bg|kniha|splash)\//g, "$1../a/$2/");
    for (const x of Object.values(bundle)) {
      if (x.type === "chunk") x.code = fix(x.code);
      else if (typeof x.source === "string") x.source = fix(x.source);
    }
  },
};

/** Stránka = index.html appky, len bez manifestu a s náhradnou pamäťou a hodinami pred všetkým ostatným. */
const page: Plugin = {
  name: "nahlad-page",
  transformIndexHtml: {
    order: "pre",
    handler: () => {
      const pre = readFileSync(resolve(here, "pre.js"), "utf8");
      return readFileSync(resolve(app, "index.html"), "utf8")
        .replace(/<link rel="(manifest|icon|apple-touch-icon|apple-touch-startup-image)"[^>]*>/g, "")
        .replace(/<head>/, `<head>\n<script>${pre}</script>`)
        .replace(/\/src\/main\.tsx/, "./entry.ts");
    },
  },
};

export default defineConfig({
  root: here,
  base: "./",
  publicDir: false,
  mode: "production",
  plugins: [swap, react(), tailwindcss(), page, paths],
  define: { __BUILD_TIME__: JSON.stringify("2027-01-15T12:00:00.000Z"), "import.meta.env.PROD": "false", "import.meta.env.MODE": '"nahlad"' },
  resolve: { alias: { "@": src, "#app": src } },
  build: {
    outDir: process.env.OUT ?? resolve(repo, "dist-nahlad"),
    emptyOutDir: true,
    assetsDir: "",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 6000,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true, entryFileNames: "app.js", assetFileNames: "[name][extname]" } },
  },
});
