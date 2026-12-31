import { createFileRoute } from "@tanstack/react-router";
import { siteConfig } from "@/config/site";

export const Route = createFileRoute("/_protected/app")({
  head: () => ({ meta: [{ title: `App | ${siteConfig.name}` }] }),
  component: AppPage,
});

function AppPage() {
  const { user } = Route.useRouteContext().session;

  return (
    <section className="mx-auto max-w-3xl" aria-label="Workspace">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Welcome, {user.name}.
      </h1>
      <p className="mt-3 break-all text-sm text-muted-foreground">
        Signed in as {user.email}
      </p>
    </section>
  );
}
