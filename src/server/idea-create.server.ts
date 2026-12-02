import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { ResultSetHeader } from "mysql2";
import { z } from "zod";
import { getPool } from "./db.server";
import { loadSessionUser } from "./auth-session.server";
import { validateIdeaImage } from "./idea-image-policy";

const dataSchema = z
  .object({
    title: z.string().trim().min(5).max(120),
    description: z.string().trim().min(20).max(10_000),
    categoryId: z.string().regex(/^[1-9][0-9]{0,19}$/),
    ownershipConfirmed: z.literal(true),
  })
  .strict();

/** Only verified individual sessions may submit; author is always the authenticated actor. */
export async function createIdeaFromUpload(
  fields: unknown,
  contents: Uint8Array,
  mimeType: string,
): Promise<{ id: string; status: "pending" }> {
  const user = await loadSessionUser();
  if (!user || user.role !== "individual")
    throw new Error("ثبت ایده فقط برای حساب ایده‌پرداز مجاز است.");
  const data = dataSchema.safeParse(fields);
  if (!data.success) throw new Error("برای ثبت ایده، تکمیل فیلدها و تأیید مالکیت الزامی است.");
  const image = validateIdeaImage(contents, mimeType);
  const filename = `${randomUUID()}.${image.extension}`;
  const uploadDir = resolve(process.env["IDEA_UPLOAD_DIR"] || "var/idea-images");
  const fullPath = join(uploadDir, filename);
  const connection = await getPool().getConnection();
  let wroteFile = false;
  try {
    await connection.beginTransaction();
    // Atomic category lookup + idea insert; never trust a submitted category label.
    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO ideas (user_id, category_id, title, description, status, ownership_confirmed)
       SELECT ?, c.id, ?, ?, 'pending', TRUE FROM categories AS c WHERE c.id = ? AND c.active = TRUE`,
      [user.id, data.data.title, data.data.description, data.data.categoryId],
    );
    if (result.affectedRows !== 1) throw new Error("دسته‌بندی انتخاب‌شده معتبر نیست.");
    await mkdir(uploadDir, { recursive: true, mode: 0o700 });
    await writeFile(fullPath, image.bytes, { flag: "wx", mode: 0o600 });
    wroteFile = true;
    await connection.execute(
      "INSERT INTO idea_images (idea_id, storage_path, mime_type, bytes_size) VALUES (?, ?, ?, ?)",
      [String(result.insertId), filename, image.mimeType, image.bytes.length],
    );
    await connection.commit();
    return { id: String(result.insertId), status: "pending" };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Idea rollback failed", rollbackError);
    }
    if (wroteFile) {
      try {
        await unlink(fullPath);
      } catch (cleanupError) {
        console.error("Idea image cleanup failed", cleanupError);
      }
    }
    if (error instanceof Error && error.message === "دسته‌بندی انتخاب‌شده معتبر نیست.") throw error;
    console.error("Idea submission failed", {
      code: (error as { code?: string }).code ?? "UNKNOWN",
    });
    throw new Error("ثبت ایده انجام نشد؛ لطفاً دوباره تلاش کنید.");
  } finally {
    connection.release();
  }
}
