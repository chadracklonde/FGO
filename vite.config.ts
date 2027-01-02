import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["logo.png", "symbole.png", "symbole-blanc.png"],
      workbox: { globPatterns: ["**/*.{js,css,html,woff2}", "photos/*.webp"], maximumFileSizeToCacheInBytes: 4_000_000 },
      manifest: {
        name: "Hub FGO",
        short_name: "Hub FGO",
        id: "/",
        description: "Plateforme cloud de gestion de la Fondation Georges Okanda",
        lang: "fr",
        display: "standalone",
        start_url: "/",
        background_color: "#ffffff",
        theme_color: "#083a4c",
        icons: [
          { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unite", include: ["tests/**/*.test.{ts,tsx}"], exclude: ["tests/regles/**"], environment: "jsdom", env: { VITE_DOMAINE_COMPTES: "exemple.org", VITE_RELAIS_EMAIL: "" } },
      },
      {
        extends: true,
        test: { name: "regles", include: ["tests/regles/**/*.test.ts"], environment: "node", fileParallelism: false, testTimeout: 20000, hookTimeout: 60000 },
      },
    ],
  },
});
