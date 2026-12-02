import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CURRENT_USER_QUERY_KEY } from "@/hooks/use-current-user";
import { profileInitial } from "@/lib/profile-format";
import type { SessionUser } from "@/server/auth.functions";

/** Uploads the authenticated user's portrait; never trusts a provided user ID. */
export function ProfileAvatar({
  user,
  displayName,
  size = 64,
}: {
  user: SessionUser;
  displayName: string;
  size?: number;
}) {
  const queryClient = useQueryClient();
  const [version, setVersion] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const url = user.avatarUrl ? `${user.avatarUrl}${version === null ? "" : `?v=${version}`}` : null;

  async function upload(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size < 1 ||
      file.size > 1_048_576
    ) {
      setError("تصویر باید JPG، PNG یا WebP و حداکثر ۱ مگابایت باشد.");
      return;
    }
    setUploading(true);
    setError("");
    setMessage("");
    const form = new FormData();
    form.set("image", file);
    try {
      const response = await fetch("/api/profile-avatar", {
        method: "POST",
        body: form,
        credentials: "same-origin",
      });
      const result = (await response.json()) as { avatarUrl?: string; error?: string };
      if (!response.ok || !result.avatarUrl)
        throw new Error(result.error || "بارگذاری تصویر ناموفق بود.");
      queryClient.setQueryData<SessionUser | null>(CURRENT_USER_QUERY_KEY, (current) =>
        current ? { ...current, avatarUrl: result.avatarUrl ?? null } : current,
      );
      setVersion(Date.now());
      setMessage("تصویر پروفایل ذخیره شد.");
      await queryClient.invalidateQueries({ queryKey: CURRENT_USER_QUERY_KEY });
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "بارگذاری تصویر ناموفق بود.");
    } finally {
      setUploading(false);
    }
  }
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: ".4rem", flexShrink: 0 }}>
      <div
        className="im-avatar"
        style={{ width: size, height: size, fontSize: "1.5rem", overflow: "hidden" }}
      >
        {url ? (
          <img
            src={url}
            alt={`تصویر پروفایل ${displayName}`}
            width={size}
            height={size}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          profileInitial(displayName, user.email)
        )}
      </div>
      <label
        className="im-btn im-btn-outline im-btn-sm"
        style={{ cursor: uploading ? "wait" : "pointer" }}
      >
        {uploading ? "در حال آپلود..." : "تغییر عکس"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = "";
          }}
          style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
          aria-label="انتخاب عکس پروفایل"
        />
      </label>
      {message && (
        <span className="im-small" role="status">
          {message}
        </span>
      )}
      {error && (
        <span className="im-small im-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
