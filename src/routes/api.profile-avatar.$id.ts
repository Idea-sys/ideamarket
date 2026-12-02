import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/profile-avatar/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[1-9][0-9]{0,19}$/.test(params.id))
          return new Response("Not found", { status: 404 });
        const { readMyAvatar } = await import("@/server/profile-avatar.server");
        return readMyAvatar(params.id);
      },
    },
  },
});
