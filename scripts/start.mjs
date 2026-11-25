/** Cross-platform production launcher (works in Windows PowerShell and Linux). */
import { existsSync } from "node:fs";

if (!existsSync(new URL("../.output/server/index.mjs", import.meta.url))) {
  console.error("Production output missing. Run the production build first.");
  process.exitCode = 1;
} else {
  // Do not allow a copied development .env to disable Secure session cookies.
  process.env.NODE_ENV = "production";
  await import("../.output/server/index.mjs");
}
