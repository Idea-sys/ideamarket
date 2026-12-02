import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/profile-avatar")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isSameOriginRequest, readLimitedBody } =
          await import("@/server/idea-upload-policy");
        if (
          !isSameOriginRequest(
            request.url,
            request.headers.get("origin"),
            request.headers.get("referer"),
          )
        ) {
          return Response.json({ error: "درخواست نامعتبر است." }, { status: 403 });
        }
        const site = request.headers.get("sec-fetch-site");
        if (site && site !== "same-origin" && site !== "none") {
          return Response.json({ error: "درخواست نامعتبر است." }, { status: 403 });
        }
        const { loadSessionUser } = await import("@/server/auth-session.server");
        const user = await loadSessionUser();
        if (!user || user.role === "admin")
          return Response.json({ error: "دسترسی ندارید." }, { status: 401 });
        const ct = request.headers.get("content-type") || "";
        if (!ct.startsWith("multipart/form-data;"))
          return Response.json({ error: "فرمت درخواست نامعتبر است." }, { status: 415 });
        const sizeText = request.headers.get("content-length");
        const declared = Number(sizeText);
        if (sizeText && (!Number.isSafeInteger(declared) || declared < 1 || declared > 1_300_000)) {
          return Response.json({ error: "حجم درخواست بیش از حد مجاز است." }, { status: 413 });
        }
        try {
          const bytes = await readLimitedBody(request.body, 1_300_000);
          const boundedRequest = new Request(request.url, {
            method: "POST",
            headers: { "content-type": ct },
            body: new Uint8Array(bytes).buffer,
          });
          const form = await boundedRequest.formData();
          const image = form.get("image");
          if (!(image instanceof File) || !image.size || image.size > 1_048_576) {
            return Response.json(
              { error: "تصویر پروفایل باید حداکثر ۱ مگابایت باشد." },
              { status: 422 },
            );
          }
          const { uploadMyAvatar } = await import("@/server/profile-avatar.server");
          const result = await uploadMyAvatar(
            new Uint8Array(await image.arrayBuffer()),
            image.type,
          );
          return Response.json(result, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          const message = error instanceof Error ? error.message : "تصویر نامعتبر است.";
          if (message.includes("حجم درخواست"))
            return Response.json({ error: message }, { status: 413 });
          if (/^(فرمت تصویر|حجم تصویر|محتوای فایل|اندازه تصویر)/.test(message)) {
            return Response.json({ error: message }, { status: 422 });
          }
          console.error("Avatar upload error", {
            code: (error as { code?: string }).code ?? "UNKNOWN",
          });
          return Response.json({ error: "بارگذاری تصویر انجام نشد." }, { status: 500 });
        }
      },
    },
  },
});
