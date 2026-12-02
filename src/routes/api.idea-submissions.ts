import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/idea-submissions")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Use TanStack Start's own server route, not a separate backend framework.
        const { isSameOriginRequest, readLimitedBody, MAX_IDEA_REQUEST_BYTES } =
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
        // Reject unauthenticated requests before accepting or parsing image bytes.
        const { loadSessionUser } = await import("@/server/auth-session.server");
        const current = await loadSessionUser();
        if (!current || current.role === "admin") {
          return Response.json({ error: "برای ثبت ایده با حساب مجاز وارد شوید." }, { status: 401 });
        }
        if (current.role !== "individual") {
          return Response.json(
            { error: "ثبت ایده فقط برای حساب ایده‌پرداز مجاز است." },
            { status: 403 },
          );
        }
        const contentType = request.headers.get("content-type") || "";
        if (!contentType.startsWith("multipart/form-data;")) {
          return Response.json({ error: "فرمت درخواست نامعتبر است." }, { status: 415 });
        }
        const declared = Number(request.headers.get("content-length"));
        if (
          request.headers.get("content-length") &&
          (!Number.isSafeInteger(declared) || declared > MAX_IDEA_REQUEST_BYTES || declared < 1)
        ) {
          return Response.json({ error: "حجم درخواست بیش از حد مجاز است." }, { status: 413 });
        }
        try {
          const bytes = await readLimitedBody(request.body);
          const boundedRequest = new Request(request.url, {
            method: "POST",
            headers: { "content-type": contentType },
            body: new Uint8Array(bytes).buffer,
          });
          let form: FormData;
          try {
            form = await boundedRequest.formData();
          } catch {
            return Response.json({ error: "فرمت فرم ارسالی نامعتبر است." }, { status: 400 });
          }
          if (form.get("ownershipConfirmed") !== "true") {
            return Response.json(
              { error: "برای ثبت ایده باید مالکیت آن را تأیید کنید." },
              { status: 422 },
            );
          }
          const image = form.get("image");
          if (!(image instanceof File) || image.size > 2 * 1024 * 1024 || !image.size) {
            return Response.json(
              { error: "تصویر باید یک فایل معتبر حداکثر ۲ مگابایتی باشد." },
              { status: 422 },
            );
          }
          const fields = {
            title: form.get("title"),
            description: form.get("description"),
            categoryId: form.get("categoryId"),
            ownershipConfirmed: form.get("ownershipConfirmed") === "true",
          };
          const { createIdeaFromUpload } = await import("@/server/idea-create.server");
          const result = await createIdeaFromUpload(
            fields,
            new Uint8Array(await image.arrayBuffer()),
            image.type,
          );
          return Response.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          const message = error instanceof Error ? error.message : "درخواست نامعتبر است.";
          if (message.includes("حجم درخواست"))
            return Response.json({ error: message }, { status: 413 });
          if (
            /^(برای ثبت ایده|برای ثبت ایده باید|عنوان، توضیحات|فرمت تصویر|حجم تصویر|محتوای فایل|دسته‌بندی)/.test(
              message,
            )
          ) {
            return Response.json({ error: message }, { status: 422 });
          }
          console.error("Idea upload request failed", {
            errorType: error instanceof Error ? error.name : "unknown",
          });
          return Response.json({ error: "ثبت ایده انجام نشد؛ دوباره تلاش کنید." }, { status: 500 });
        }
      },
    },
  },
});
