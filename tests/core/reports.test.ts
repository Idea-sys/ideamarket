import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  REPORT_CATEGORIES,
  REPORT_DETAIL_MAX,
  REPORTS_PER_DAY,
  canSubmitReport,
  cleanReportDetails,
  reportCategoryLabel,
  reportReason,
  validReviewAction,
} from "../../src/lib/report-policy.ts";

const read = (path: string) => readFileSync(path, "utf8");

describe("phase 5 reports (isolated / structural, NOT live MySQL E2E)", () => {
  it("allows only personal and business accounts to report", () => {
    assert.equal(canSubmitReport("individual"), true);
    assert.equal(canSubmitReport("business"), true);
    assert.equal(canSubmitReport("admin"), false);
    assert.equal(canSubmitReport(null), false);
  });
  it("has a bounded set of reasons and accepts optional safe Persian details", () => {
    assert.equal(REPORT_CATEGORIES.length, 5);
    assert.equal(reportCategoryLabel("spam"), "هرزنامه یا تبلیغات");
    assert.equal(reportReason("spam", ""), "هرزنامه یا تبلیغات");
    assert.equal(reportReason("spam", "توضیح فارسی"), "هرزنامه یا تبلیغات\nتوضیح فارسی");
    assert.equal(cleanReportDetails("   توضیح\n تست   "), "توضیح\n تست");
    assert.equal(cleanReportDetails("  "), "");
    assert.equal(cleanReportDetails("a".repeat(REPORT_DETAIL_MAX)), "a".repeat(REPORT_DETAIL_MAX));
    assert.equal(cleanReportDetails("a".repeat(REPORT_DETAIL_MAX + 1)), null);
    assert.equal(cleanReportDetails("aaa\u0000bbb"), null);
    assert.equal(cleanReportDetails("aaa\u007fbbb"), null);
  });
  it("disallows ambiguous admin review combinations and rejects open-to-open", () => {
    assert.equal(validReviewAction("resolved", "hide"), true);
    assert.equal(validReviewAction("dismissed", "none"), true);
    assert.equal(validReviewAction("resolved", "none"), false);
    assert.equal(validReviewAction("dismissed", "hide"), false);
    assert.equal(validReviewAction("open", "hide"), false);
  });
  it("uses validation and dynamic server imports, never exports database calls to client", () => {
    const wrappers = read("src/server/reports.functions.ts");
    assert.match(wrappers, /createServerFn\(\{ method: "POST" \}\)/);
    assert.match(wrappers, /createServerFn\(\{ method: "GET" \}\)/);
    assert.match(wrappers, /\.strict\(\)/);
    assert.match(wrappers, /await import\("\.\/reports\.server"\)/);
    assert.doesNotMatch(wrappers, /getPool|loadSessionUser|mysql2|INSERT INTO|UPDATE reports/);
    const dialog = read("src/components/im/ReportDialog.tsx");
    const admin = read("src/components/im/AdminReports.tsx");
    assert.doesNotMatch(dialog + admin, /from "@\/server\/reports\.server"/);
  });
  it("authenticates reporter and moderator for every operation", () => {
    const server = read("src/server/reports.server.ts");
    assert.match(server, /const user = await loadSessionUser\(\)/);
    assert.match(server, /const user = await requireActiveReporter\(\)/);
    assert.ok((server.match(/const admin = await requireAdmin\(\)/g) ?? []).length >= 2);
    assert.doesNotMatch(read("src/server/reports.functions.ts"), /reporterUserId|adminUserId/);
  });
  it("only accepts visible comments or approved ideas with active owners; checks self-report", () => {
    const server = read("src/server/reports.server.ts");
    assert.match(server, /owner\.status = 'active'/);
    assert.match(server, /i\.status = 'approved'/);
    assert.match(
      server,
      /target\.status !== \(input\.target === "idea" \? "approved" : "visible"\)/,
    );
    assert.match(server, /String\(target\.owner_id\) === user\.id/);
  });
  it("serializes abuse limits and duplicate checks inside a transaction", () => {
    const server = read("src/server/reports.server.ts");
    assert.equal(REPORTS_PER_DAY, 10);
    assert.match(server, /SELECT id FROM users WHERE id = \? AND status = 'active' FOR UPDATE/);
    assert.match(server, /DATE_SUB\(UTC_TIMESTAMP\(3\), INTERVAL 1 DAY\)/);
    assert.match(server, /reporter_user_id = \? AND \$\{targetColumn\} = \?/);
    assert.match(server, /await connection\.beginTransaction\(\)/);
    assert.match(server, /await connection\.commit\(\)/);
    assert.match(server, /await connection\.rollback\(\)/);
    assert.match(server, /connection\.release\(\)/);
  });
  it("only admin can list private reports; filters are parameterized and paginated", () => {
    const server = read("src/server/reports.server.ts");
    assert.match(server, /export async function readAdminReports\([\s\S]*?await requireAdmin\(\)/);
    assert.match(server, /INSTR\(r\.reason, \?\)/);
    assert.match(server, /LIMIT \? OFFSET \?/);
    assert.match(server, /args\.push\(filter\.status\)/);
    assert.match(server, /args\.push\(filter\.search, filter\.search, filter\.search\)/);
  });
  it("atomically resolves/dismisses reports, updates status, and audits actions", () => {
    const server = read("src/server/reports.server.ts");
    assert.match(
      server,
      /SELECT id, idea_id, comment_id, status FROM reports WHERE id = \? FOR UPDATE/,
    );
    assert.match(server, /report\.status !== "open"/);
    assert.match(server, /UPDATE reports SET status = \? WHERE id = \? AND status = 'open'/);
    assert.match(server, /UPDATE \$\{table\} SET status = \? WHERE id = \? AND status = \?/);
    assert.match(server, /INSERT INTO admin_audit_logs/);
    assert.match(server, /"review_report"/);
  });
  it("supports only hidden-content restoration, with audit and no deletion", () => {
    const server = read("src/server/reports.server.ts");
    assert.match(server, /content\.status !== "hidden"/);
    assert.match(server, /"restore_reported_content"/);
    assert.match(server, /UPDATE \$\{table\} SET status = \? WHERE id = \? AND status = 'hidden'/);
    assert.doesNotMatch(server, /DELETE FROM reports|DELETE FROM comments|DELETE FROM ideas/);
  });
  it("uses the existing report and audit tables without destructive schema changes", () => {
    const foundation = read("db/migrations/001_foundation.sql");
    assert.match(foundation, /CREATE TABLE reports \(/);
    assert.match(foundation, /ENUM\('open','resolved','dismissed'\)/);
    assert.match(foundation, /ck_report_target/);
    assert.match(foundation, /CREATE TABLE admin_audit_logs \(/);
  });
  it("wires reporting into idea/comment views and admin queue", () => {
    const ideaUi = read("src/components/im/IdeaInteractions.tsx");
    assert.match(ideaUi, /ReportDialog/);
    assert.match(ideaUi, /onReport=/);
    const admin = read("src/routes/admin.tsx");
    assert.match(admin, /<AdminReports \/>/);
    assert.doesNotMatch(admin, /مدیریت گزارش‌ها در مرحله بعد/);
  });
});
