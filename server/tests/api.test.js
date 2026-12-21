const assert = require("node:assert/strict");
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const Project = require("../models/Project");
const Issue = require("../models/Issue");
const Notification = require("../models/Notification");
const AuditLog = require("../models/AuditLog");
const Invite = require("../models/Invite");
const Sprint = require("../models/Sprint");
const Attachment = require("../models/Attachment");

const BASE = (process.env.TEST_API_URL || "http://127.0.0.1:5000/api").replace(/\/$/, "");
const RUN_ID = Date.now().toString(36).toUpperCase().slice(-4);
const TEST_PROJECT_KEY = `T${RUN_ID.replace(/[^A-Z0-9]/g, "X").slice(0, 4)}`;
const TEST_EMAIL_1 = `test-admin-${RUN_ID.toLowerCase()}@devtrack.test`;
const TEST_EMAIL_2 = `test-member-${RUN_ID.toLowerCase()}@devtrack.test`;
const TEST_EMAIL_3 = `test-role-admin-${RUN_ID.toLowerCase()}@devtrack.test`;
const TEST_INVITE_EMAIL = `test-invite-${RUN_ID.toLowerCase()}@devtrack.test`;
const TEST_NAME_1 = `TestAdmin_${RUN_ID}`;
const TEST_NAME_2 = `TestMember_${RUN_ID}`;
const TEST_NAME_3 = `TestRoleAdmin_${RUN_ID}`;
const TEST_NAME_INVITED = `TestInvited_${RUN_ID}`;

async function req(method, path, { token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  if (res.status !== 204) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }
  return { status: res.status, data };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function run() {
  console.log(`\nRunning DevTrack API integration tests against ${BASE}\n`);
  const createdIssueIds = [];
  let createdProjectId = null;
  let token1 = null;
  let token2 = null;
  let adminToken = null;
  let user2Id = null;
  let adminUserId = null;
  let createdSprintId = null;

  try {
    await test("GET /health returns 200 with connected database", async () => {
      const { status, data } = await req("GET", "/health");
      assert.equal(status, 200);
      assert.equal(data.status, "ok");
      assert.equal(data.database, "connected");
    });

    await test("POST /auth/register creates first test user", async () => {
      const { status, data } = await req("POST", "/auth/register", {
        body: { name: TEST_NAME_1, email: TEST_EMAIL_1, password: "password123", title: "QA Lead" },
      });
      assert.equal(status, 201);
      assert.ok(data.token);
      assert.equal(data.user.email, TEST_EMAIL_1);
      token1 = data.token;
    });

    await test("POST /auth/register rejects duplicate email with 409", async () => {
      const { status } = await req("POST", "/auth/register", {
        body: { name: "Dup", email: TEST_EMAIL_1, password: "password123" },
      });
      assert.equal(status, 409);
    });

    await test("POST /auth/register creates second test user", async () => {
      const { status, data } = await req("POST", "/auth/register", {
        body: { name: TEST_NAME_2, email: TEST_EMAIL_2, password: "password123" },
      });
      assert.equal(status, 201);
      assert.ok(data.token);
      assert.equal(data.user.role, "Member");
      assert.equal(data.user.password, undefined);
      token2 = data.token;
      user2Id = data.user._id;
    });

    await test("POST /auth/register rejects user-supplied role escalation with 400", async () => {
      const { status } = await req("POST", "/auth/register", {
        body: {
          name: "Sneaky Admin",
          email: `sneaky-${RUN_ID.toLowerCase()}@devtrack.test`,
          password: "password123",
          role: "Admin",
        },
      });
      assert.equal(status, 400);
    });

    await test("POST /auth/login succeeds with valid credentials", async () => {
      const { status, data } = await req("POST", "/auth/login", {
        body: { email: TEST_EMAIL_1, password: "password123" },
      });
      assert.equal(status, 200);
      assert.ok(data.token);
    });

    await test("POST /auth/login fails with wrong password (401)", async () => {
      const { status } = await req("POST", "/auth/login", {
        body: { email: TEST_EMAIL_1, password: "wrongpassword" },
      });
      assert.equal(status, 401);
    });

    await test("GET /auth/me requires Bearer token (401 without, 200 with)", async () => {
      const unauth = await req("GET", "/auth/me");
      assert.equal(unauth.status, 401);

      const auth = await req("GET", "/auth/me", { token: token1 });
      assert.equal(auth.status, 200);
      assert.equal(auth.data.user.name, TEST_NAME_1);
    });

    await test("POST /projects creates project with uppercase key", async () => {
      const { status, data } = await req("POST", "/projects", {
        token: token1,
        body: { name: "Test Project", key: TEST_PROJECT_KEY, description: "Integration test project", color: "#6256cf" },
      });
      assert.equal(status, 201);
      assert.equal(data.project.key, TEST_PROJECT_KEY);
      createdProjectId = data.project._id;
    });

    await test("POST /projects rejects duplicate key with 409", async () => {
      const { status } = await req("POST", "/projects", {
        token: token1,
        body: { name: "Dup Project", key: TEST_PROJECT_KEY },
      });
      assert.equal(status, 409);
    });

    await test("POST /issues rejects invalid payload with 400", async () => {
      const { status } = await req("POST", "/issues", {
        token: token1,
        body: { title: "", description: "" },
      });
      assert.equal(status, 400);
    });

    await test("POST /issues rejects unsupported fields with 400", async () => {
      const { status } = await req("POST", "/issues", {
        token: token1,
        body: { title: "Hi", description: "Desc", evilField: true },
      });
      assert.equal(status, 400);
    });

    let issue1 = null;
    let issue2 = null;

    await test("POST /issues creates issues with sequential keys & logs activity", async () => {
      const r1 = await req("POST", "/issues", {
        token: token1,
        body: {
          project: createdProjectId,
          title: `Login bug ${RUN_ID}`,
          description: "Button does not respond",
          type: "Bug",
          priority: "High",
          status: "Open",
          assignee: TEST_NAME_2,
          labels: ["Auth", "frontend", "auth"],
          environment: "Production",
          stepsToReproduce: "1. Open login\n2. Click button",
          dueDate: "2026-01-01",
        },
      });
      assert.equal(r1.status, 201);
      assert.equal(r1.data.issue.issueKey, `${TEST_PROJECT_KEY}-1`);
      assert.deepEqual(r1.data.issue.labels, ["auth", "frontend"]);
      assert.equal(r1.data.issue.activity.length, 1);
      issue1 = r1.data.issue;
      createdIssueIds.push(issue1._id);

      const r2 = await req("POST", "/issues", {
        token: token1,
        body: {
          project: createdProjectId,
          title: `API pagination ${RUN_ID}`,
          description: "Support pagination params",
          type: "Feature",
          priority: "Low",
          status: "Open",
        },
      });
      assert.equal(r2.status, 201);
      assert.equal(r2.data.issue.issueKey, `${TEST_PROJECT_KEY}-2`);
      issue2 = r2.data.issue;
      createdIssueIds.push(issue2._id);
    });

    await test("GET /issues/:id validates ObjectId (400) and missing ID (404)", async () => {
      const bad = await req("GET", "/issues/not-an-id");
      assert.equal(bad.status, 400);

      const missing = await req("GET", "/issues/000000000000000000000000");
      assert.equal(missing.status, 404);
    });

    await test("GET /issues supports search, project, type, status, priority, sort", async () => {
      const { status, data } = await req(
        "GET",
        `/issues?project=${createdProjectId}&search=${TEST_PROJECT_KEY}-1&priority=High&type=Bug`,
      );
      assert.equal(status, 200);
      assert.equal(data.issues.length, 1);
      assert.equal(data.issues[0]._id, issue1._id);
    });

    await test("GET /issues/stats returns accurate project counts", async () => {
      const { status, data } = await req("GET", `/issues/stats?project=${createdProjectId}`);
      assert.equal(status, 200);
      assert.equal(data.stats.total, 2);
      assert.equal(data.stats.open, 2);
      assert.equal(data.stats.highPriorityOpen, 1);
      assert.equal(data.stats.overdue, 1);
    });

    await test("PATCH /issues/:id updates fields and records activity history", async () => {
      const { status, data } = await req("PATCH", `/issues/${issue1._id}`, {
        token: token2,
        body: { status: "In Progress", priority: "Medium" },
      });
      assert.equal(status, 200);
      assert.equal(data.issue.status, "In Progress");
      assert.equal(data.issue.priority, "Medium");
      assert.ok(data.issue.activity.some((a) => a.action.includes("Open to In Progress")));
      assert.ok(data.issue.activity.some((a) => a.action.includes("High to Medium")));
    });

    let commentId = null;
    await test("POST /issues/:id/comments adds comment and DELETE removes it", async () => {
      const add = await req("POST", `/issues/${issue1._id}/comments`, {
        token: token2,
        body: { text: "Looking into this bug now." },
      });
      assert.equal(add.status, 201);
      assert.equal(add.data.issue.comments.length, 1);
      commentId = add.data.issue.comments[0]._id;

      const del = await req("DELETE", `/issues/${issue1._id}/comments/${commentId}`, { token: token2 });
      assert.equal(del.status, 200);
      assert.equal(del.data.issue.comments.length, 0);
    });

    await test("GET /notifications shows auto-generated notifications and marks read", async () => {
      const { status, data } = await req("GET", "/notifications", { token: token2 });
      assert.equal(status, 200);
      assert.ok(data.unreadCount >= 1);
      const firstId = data.notifications[0]._id;

      const marked = await req("PATCH", `/notifications/${firstId}/read`, { token: token2 });
      assert.equal(marked.status, 200);
      assert.equal(marked.data.notification.read, true);

      const allRead = await req("PATCH", "/notifications/read-all", { token: token1, body: {} });
      assert.equal(allRead.status, 200);
    });

    await test("POST /issues/bulk rejects invalid status value with 400", async () => {
      const { status } = await req("POST", "/issues/bulk", {
        token: token1,
        body: { ids: [issue1._id], action: "status", value: "InvalidStatus" },
      });
      assert.equal(status, 400);
    });

    await test("POST /issues/bulk updates status on multiple issues", async () => {
      const { status, data } = await req("POST", "/issues/bulk", {
        token: token1,
        body: { ids: [issue1._id, issue2._id], action: "status", value: "Resolved" },
      });
      assert.equal(status, 200);
      assert.equal(data.issues.length, 2);
      assert.ok(data.issues.every((i) => i.status === "Resolved"));
    });

    await test("POST /issues/bulk deletes multiple issues", async () => {
      const { status, data } = await req("POST", "/issues/bulk", {
        token: token1,
        body: { ids: [issue1._id, issue2._id], action: "delete" },
      });
      assert.equal(status, 200);
      assert.equal(data.deletedCount, 2);
      createdIssueIds.length = 0;
    });

    await test("GET /auth/team hides email/role/createdAt from unauthenticated and Member callers", async () => {
      const unauth = await req("GET", "/auth/team");
      assert.equal(unauth.status, 200);
      assert.ok(Array.isArray(unauth.data.users) && unauth.data.users.length > 0);
      assert.equal(unauth.data.users[0].email, undefined);
      assert.equal(unauth.data.users[0].password, undefined);
      assert.equal(unauth.data.users[0].role, undefined);
      assert.equal(unauth.data.users[0].createdAt, undefined);

      const asMember = await req("GET", "/auth/team", { token: token2 });
      assert.equal(asMember.status, 200);
      assert.equal(asMember.data.users[0].email, undefined);
      assert.equal(asMember.data.users[0].password, undefined);
    });

    await test("Role administration enforces auth, Admin role, validation, and self-demotion guard", async () => {
      const regAdmin = await req("POST", "/auth/register", {
        body: { name: TEST_NAME_3, email: TEST_EMAIL_3, password: "password123", title: "Test Admin" },
      });
      assert.equal(regAdmin.status, 201);
      adminToken = regAdmin.token;
      adminUserId = regAdmin.data.user._id;

      // Elevate only our isolated test user in MongoDB to exercise Admin endpoints
      if (process.env.MONGODB_URI) {
        await mongoose.connect(process.env.MONGODB_URI);
        await User.findByIdAndUpdate(adminUserId, { role: "Admin" });
        await mongoose.disconnect();
      }
      adminToken = regAdmin.data.token;

      // Unauthenticated -> 401
      const noAuth = await req("PATCH", `/auth/team/${user2Id}/role`, { body: { role: "Viewer" } });
      assert.equal(noAuth.status, 401);

      // Member -> 403
      const asMember = await req("PATCH", `/auth/team/${user2Id}/role`, {
        token: token2,
        body: { role: "Viewer" },
      });
      assert.equal(asMember.status, 403);

      // Admin sees full sanitized list without password
      const teamAdmin = await req("GET", "/auth/team", { token: adminToken });
      assert.equal(teamAdmin.status, 200);
      const found = teamAdmin.data.users.find((u) => u._id === user2Id);
      assert.ok(found);
      assert.equal(found.email, TEST_EMAIL_2);
      assert.equal(found.role, "Member");
      assert.ok(found.createdAt);
      assert.equal(found.password, undefined);

      // Invalid ObjectId -> 400
      const badId = await req("PATCH", "/auth/team/not-a-valid-id/role", {
        token: adminToken,
        body: { role: "Viewer" },
      });
      assert.equal(badId.status, 400);

      // Missing user -> 404
      const missingUser = await req("PATCH", "/auth/team/000000000000000000000000/role", {
        token: adminToken,
        body: { role: "Viewer" },
      });
      assert.equal(missingUser.status, 404);

      // Invalid role -> 400
      const badRole = await req("PATCH", `/auth/team/${user2Id}/role`, {
        token: adminToken,
        body: { role: "SuperAdmin" },
      });
      assert.equal(badRole.status, 400);

      // Unexpected field -> 400
      const extraField = await req("PATCH", `/auth/team/${user2Id}/role`, {
        token: adminToken,
        body: { role: "Viewer", email: "hacked@devtrack.test" },
      });
      assert.equal(extraField.status, 400);

      // Admin cannot demote themselves -> 400
      const selfDemote = await req("PATCH", `/auth/team/${adminUserId}/role`, {
        token: adminToken,
        body: { role: "Member" },
      });
      assert.equal(selfDemote.status, 400);

      // Promote test user 2 to Viewer -> 200
      const toViewer = await req("PATCH", `/auth/team/${user2Id}/role`, {
        token: adminToken,
        body: { role: "Viewer" },
      });
      assert.equal(toViewer.status, 200);
      assert.equal(toViewer.data.user.role, "Viewer");
      assert.equal(toViewer.data.user.password, undefined);

      // Viewer cannot administer roles, create projects, create issues, or comment -> 403
      const viewerRoleAttempt = await req("PATCH", `/auth/team/${adminUserId}/role`, {
        token: token2,
        body: { role: "Member" },
      });
      assert.equal(viewerRoleAttempt.status, 403);

      const viewerProjectAttempt = await req("POST", "/projects", {
        token: token2,
        body: { name: "Blocked", key: "BLKD" },
      });
      assert.equal(viewerProjectAttempt.status, 403);

      const viewerIssueAttempt = await req("POST", "/issues", {
        token: token2,
        body: { title: "Blocked issue", description: "Should fail" },
      });
      assert.equal(viewerIssueAttempt.status, 403);

      const commentTarget = await req("POST", "/issues", {
        token: adminToken,
        body: { title: `Role test issue ${RUN_ID}`, description: "Temp issue for viewer comment check" },
      });
      assert.equal(commentTarget.status, 201);
      createdIssueIds.push(commentTarget.data.issue._id);

      const viewerCommentAttempt = await req("POST", `/issues/${commentTarget.data.issue._id}/comments`, {
        token: token2,
        body: { text: "Viewer should not be allowed to comment" },
      });
      assert.equal(viewerCommentAttempt.status, 403);

      const adminDeleteTarget = await req("DELETE", `/issues/${commentTarget.data.issue._id}`, {
        token: adminToken,
      });
      assert.equal(adminDeleteTarget.status, 204);
      createdIssueIds.pop();

      // Restore test user 2 to Member -> 200
      const toMember = await req("PATCH", `/auth/team/${user2Id}/role`, {
        token: adminToken,
        body: { role: "Member" },
      });
      assert.equal(toMember.status, 200);
      assert.equal(toMember.data.user.role, "Member");
    });

    await test("Invites, audit log, sprints, attachments, PR links, GitHub webhook, and pagination work end-to-end", async () => {
      // Non-admin blocked from invites, audit, and integration settings
      assert.equal((await req("GET", "/auth/invites", { token: token2 })).status, 403);
      assert.equal((await req("GET", "/audit", { token: token2 })).status, 403);
      assert.equal((await req("GET", "/integrations/settings", { token: token2 })).status, 403);

      // Admin creates invite with pre-assigned Viewer role
      const inv = await req("POST", "/auth/invites", {
        token: adminToken,
        body: { email: TEST_INVITE_EMAIL, role: "Viewer", title: "Stakeholder" },
      });
      assert.equal(inv.status, 201);
      assert.ok(inv.data.inviteToken);
      assert.equal(inv.data.invite.tokenHash, undefined);

      // Invited user accepts invite and receives Viewer role
      const accepted = await req("POST", "/auth/accept-invite", {
        body: { token: inv.data.inviteToken, name: TEST_NAME_INVITED, password: "password123" },
      });
      assert.equal(accepted.status, 201);
      assert.equal(accepted.data.user.role, "Viewer");
      assert.equal(accepted.data.user.email, TEST_INVITE_EMAIL);

      // Admin reads audit log containing role & invite events
      const auditRes = await req("GET", "/audit?limit=20", { token: adminToken });
      assert.equal(auditRes.status, 200);
      assert.ok(auditRes.data.logs.some((l) => l.action === "invite.accepted"));

      // Admin reads integration settings
      const settingsRes = await req("GET", "/integrations/settings", { token: adminToken });
      assert.equal(settingsRes.status, 200);
      assert.equal(typeof settingsRes.data.settings.githubAutoResolve, "boolean");

      // Sprint CRUD + issue with story points, attachment, PR link, and GitHub webhook
      const sp = await req("POST", "/sprints", {
        token: adminToken,
        body: { name: `Sprint ${RUN_ID}`, project: createdProjectId, goal: "Test cycle", status: "Active" },
      });
      assert.equal(sp.status, 201);
      createdSprintId = sp.data.sprint._id;

      const issueRes = await req("POST", "/issues", {
        token: adminToken,
        body: {
          project: createdProjectId,
          sprint: createdSprintId,
          estimate: 5,
          title: `Webhook test issue ${RUN_ID}`,
          description: "Testing sprint, attachment, PR link, and webhook",
        },
      });
      assert.equal(issueRes.status, 201);
      const testIssue = issueRes.data.issue;
      createdIssueIds.push(testIssue._id);
      assert.equal(testIssue.estimate, 5);

      // Pagination
      const paged = await req("GET", `/issues?project=${createdProjectId}&page=1&limit=1`);
      assert.equal(paged.status, 200);
      assert.equal(paged.data.issues.length, 1);
      assert.equal(paged.data.pagination.page, 1);
      assert.ok(paged.data.pagination.total >= 1);

      // Attachment upload, list, delete
      const att = await req("POST", `/issues/${testIssue._id}/attachments`, {
        token: adminToken,
        body: {
          filename: "note.txt",
          mimeType: "text/plain",
          data: Buffer.from("hello devtrack").toString("base64"),
        },
      });
      assert.equal(att.status, 201);
      const attList = await req("GET", `/issues/${testIssue._id}/attachments`);
      assert.equal(attList.status, 200);
      assert.equal(attList.data.attachments.length, 1);
      const attDel = await req("DELETE", `/issues/${testIssue._id}/attachments/${att.data.attachment._id}`, {
        token: adminToken,
      });
      assert.equal(attDel.status, 204);

      // Manual PR link add + remove
      const prAdd = await req("POST", `/issues/${testIssue._id}/pr-links`, {
        token: adminToken,
        body: { title: "Manual PR", url: "https://github.com/example/repo/pull/10", status: "Open" },
      });
      assert.equal(prAdd.status, 201);
      assert.equal(prAdd.data.issue.prLinks.length, 1);
      const prDel = await req("DELETE", `/issues/${testIssue._id}/pr-links/${prAdd.data.issue.prLinks[0]._id}`, {
        token: adminToken,
      });
      assert.equal(prDel.status, 200);
      assert.equal(prDel.data.issue.prLinks.length, 0);

      // GitHub webhook auto-links and auto-resolves on merged PR
      const gh = await req("POST", "/integrations/github", {
        body: {
          event: "pull_request",
          action: "closed",
          pull_request: {
            title: `Fix ${testIssue.issueKey}: resolve webhook test`,
            body: `Closes ${testIssue.issueKey}`,
            html_url: "https://github.com/example/repo/pull/99",
            merged: true,
          },
        },
      });
      assert.equal(gh.status, 200);
      assert.equal(gh.data.updated, 1);

      const afterGh = await req("GET", `/issues/${testIssue._id}`);
      assert.equal(afterGh.status, 200);
      assert.equal(afterGh.data.issue.status, "Resolved");
      assert.ok(afterGh.data.issue.prLinks.some((l) => l.status === "Merged"));

      // Cleanup temp sprint & issue via API
      assert.equal((await req("DELETE", `/issues/${testIssue._id}`, { token: adminToken })).status, 204);
      createdIssueIds.pop();
      assert.equal((await req("DELETE", `/sprints/${createdSprintId}`, { token: adminToken })).status, 204);
      createdSprintId = null;
    });

    await test("Security regressions: SSRF URLs, notification IDOR, invite replay, MIME spoof, unsafe PR URL", async () => {
      // 1. SSRF webhook URL rejection
      for (const badUrl of [
        "http://example.com/hook",
        "http://127.0.0.1:5000/api/health",
        "https://localhost/hook",
        "https://169.254.169.254/latest/meta-data/",
        "https://10.0.0.1/internal",
      ]) {
        const res = await req("PATCH", "/integrations/settings", {
          token: adminToken,
          body: { webhookUrl: badUrl },
        });
        assert.equal(res.status, 400, `Expected 400 for SSRF URL: ${badUrl}`);
      }

      // 2. Cross-user notification IDOR protection
      const notifIssue = await req("POST", "/issues", {
        token: adminToken,
        body: { title: `Notif IDOR ${RUN_ID}`, description: "Test", assignee: TEST_NAME_2 },
      });
      assert.equal(notifIssue.status, 201);
      createdIssueIds.push(notifIssue.data.issue._id);

      const user2Notifs = await req("GET", "/notifications", { token: token2 });
      assert.equal(user2Notifs.status, 200);
      const targetNotif = user2Notifs.data.notifications.find(
        (n) => n.issue === notifIssue.data.issue._id,
      );
      assert.ok(targetNotif);

      const idorAttempt = await req("PATCH", `/notifications/${targetNotif._id}/read`, {
        token: adminToken,
      });
      assert.equal(idorAttempt.status, 403);

      // 3. Invite replay / double-use blocked
      const replayInv = await req("POST", "/auth/invites", {
        token: adminToken,
        body: { email: `replay-${RUN_ID.toLowerCase()}@devtrack.test`, role: "Member" },
      });
      assert.equal(replayInv.status, 201);
      const revokeRes = await req("DELETE", `/auth/invites/${replayInv.data.invite._id}`, { token: adminToken });
      assert.equal(revokeRes.status, 200);
      const useRevoked = await req("POST", "/auth/accept-invite", {
        body: { token: replayInv.data.inviteToken, name: "Revoked", password: "password123" },
      });
      assert.equal(useRevoked.status, 400);

      // 4. Attachment MIME spoofing rejected (HTML pretending to be PNG)
      const spoofed = await req("POST", `/issues/${notifIssue.data.issue._id}/attachments`, {
        token: adminToken,
        body: {
          filename: "evil.png",
          mimeType: "image/png",
          data: Buffer.from("<script>alert(1)</script>").toString("base64"),
        },
      });
      assert.equal(spoofed.status, 400);

      // 5. GitHub webhook rejects non-http(s) PR URLs
      const badGhUrl = await req("POST", "/integrations/github", {
        body: {
          event: "pull_request",
          action: "opened",
          pull_request: {
            title: "Bad PR",
            html_url: "javascript:alert(1)",
            merged: false,
          },
        },
      });
      assert.equal(badGhUrl.status, 400);

      // Clean up temp issue & revoked invite
      assert.equal((await req("DELETE", `/issues/${notifIssue.data.issue._id}`, { token: adminToken })).status, 204);
      createdIssueIds.pop();
    });

    await test("GET /unknown returns 404 JSON error", async () => {
      const { status } = await req("GET", "/does-not-exist");
      assert.equal(status, 404);
    });

    console.log(`\nALL ${passed} TESTS PASSED!\n`);
  } finally {
    // Cleanup all test records directly in MongoDB
    try {
      if (process.env.MONGODB_URI) {
        await mongoose.connect(process.env.MONGODB_URI);
        if (createdIssueIds.length) {
          await Issue.deleteMany({ _id: { $in: createdIssueIds } });
          await Notification.deleteMany({ issue: { $in: createdIssueIds } });
          await Attachment.deleteMany({ issue: { $in: createdIssueIds } });
        }
        if (createdSprintId) {
          await Sprint.deleteOne({ _id: createdSprintId });
        }
        await Invite.deleteMany({ email: { $in: [TEST_INVITE_EMAIL, `replay-${RUN_ID.toLowerCase()}@devtrack.test`] } });
        await AuditLog.deleteMany({ actor: { $in: [TEST_NAME_1, TEST_NAME_2, TEST_NAME_3, TEST_NAME_INVITED] } });
        await Notification.deleteMany({ recipient: { $in: [TEST_NAME_1, TEST_NAME_2, TEST_NAME_3, TEST_NAME_INVITED] } });
        await Notification.deleteMany({ actor: { $in: [TEST_NAME_1, TEST_NAME_2, TEST_NAME_3, TEST_NAME_INVITED] } });
        if (createdProjectId) {
          await Project.deleteOne({ _id: createdProjectId });
        }
        await User.deleteMany({ email: { $in: [TEST_EMAIL_1, TEST_EMAIL_2, TEST_EMAIL_3, TEST_INVITE_EMAIL] } });
        await mongoose.disconnect();
      }
    } catch (cleanupError) {
      console.error("Cleanup warning:", cleanupError.message);
    }
  }
}

run().catch((error) => {
  console.error("\nTEST FAILED:", error.message);
  process.exit(1);
});
