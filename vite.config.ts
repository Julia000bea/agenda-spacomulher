// Configuração de build independente do Lovable.
// Padrão: Cloudflare Workers (plano grátis permite uso comercial).
// Para outro destino, defina NITRO_PRESET (ex.: "node-server", "netlify", "vercel").
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";

export default defineConfig(({ command }) => ({
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // src/server.ts envolve o servidor para mostrar uma página de erro amigável.
      server: { entry: "server" },
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
    }),
    ...(command === "build"
      ? [
          nitro({
            preset: process.env["NITRO_PRESET"] || "cloudflare-module",
            // Data fixa: builds iguais em qualquer dia (não muda o comportamento da Cloudflare sem querer).
            compatibilityDate: "2026-11-01",
            cloudflare: {
              nodeCompat: true,
              deployConfig: true,
              // Precisa ser igual ao "Project name" criado na Cloudflare (ver MIGRACAO.md).
              wrangler: { name: "agenda-spaco-mulher" },
            },
          }),
        ]
      : []),
    viteReact(),
  ],
  resolve: {
    dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"],
    alias: {
      "entities/lib/decode.js": fileURLToPath(new URL("./node_modules/entities/lib/decode.js", import.meta.url)),
      "entities/lib/encode.js": fileURLToPath(new URL("./node_modules/entities/lib/encode.js", import.meta.url)),
      entities: fileURLToPath(new URL("./node_modules/entities", import.meta.url)),
    },
  },
}));
