import { createFileRoute } from "@tanstack/react-router";
import { checkDatabaseHealth } from "@/db/index.server";

// Readiness check for orchestrators and load balancers. Verifies PostgreSQL
// connectivity without exposing credentials or internal error details.
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const healthy = await checkDatabaseHealth();
        return Response.json(
          { status: healthy ? "ok" : "unavailable" },
          {
            status: healthy ? 200 : 503,
            headers: { "Cache-Control": "no-store" },
          },
        );
      },
    },
  },
});
