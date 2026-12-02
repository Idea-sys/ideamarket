import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old subscription route retired. The historical records remain in MySQL. */
export const Route = createFileRoute("/checkout")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
  component: () => null,
});
