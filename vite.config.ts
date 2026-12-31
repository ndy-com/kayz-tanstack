import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

export default defineConfig(({ command, mode }) => {
  // Server modules read process.env. In development Vite only exposes VITE_*
  // to the browser, so loading the whole file here never leaks a secret.
  if (command === "serve") {
    for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), "")))
      if (process.env[key] === undefined) process.env[key] = value;
  }
  return {
    server: { port: 3000 },
    resolve: { tsconfigPaths: true },
    // node-server emits .output/server/index.mjs, a portable Node server that
    // honors PORT and HOST. The Dockerfile ships only that folder.
    nitro: {
      preset: "node-server",
      routeRules: {
        "/**": { headers: securityHeaders },
        "/app": {
          headers: { ...securityHeaders, "Cache-Control": "private, no-store" },
        },
        "/app/**": {
          headers: { ...securityHeaders, "Cache-Control": "private, no-store" },
        },
        "/admin": {
          headers: { ...securityHeaders, "Cache-Control": "private, no-store" },
        },
        "/admin/**": {
          headers: { ...securityHeaders, "Cache-Control": "private, no-store" },
        },
      },
    },
    plugins: [
      tailwindcss(),
      tanstackStart(),
      // Nitro is the deployment adapter; development uses Start's own server.
      command === "build" && nitro(),
      // React's plugin must come after Start's.
      viteReact(),
    ],
  };
});
