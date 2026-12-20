const assert = require("node:assert/strict");
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const Project = require("../models/Project");
const Issue = require("../models/Issue");
const Notification = require("../models/Notification");

const BASE = (process.env.TEST_API_URL || "http://127.0.0.1:5000/api").replace(/\/$/, "");
const RUN_ID = Date.now().toString(36).toUpperCase().slice(-4);
const TEST_PROJECT_KEY = `T${RUN_ID.replace(/[^A-Z0-9]/g, "X").slice(0, 4)}`;
const TEST_EMAIL_1 = `test-admin-${RUN_ID.toLowerCase()}@devtrack.test`;
const TEST_EMAIL_2 = `test-member-${RUN_ID.toLowerCase()}@devtrack.test`;
const TEST_NAME_1 = `TestAdmin_${RUN_ID}`;
const TEST_NAME_2 = `TestMember_${RUN_ID}`;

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
      token2 = data.token;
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
        }
        await Notification.deleteMany({ recipient: { $in: [TEST_NAME_1, TEST_NAME_2] } });
        await Notification.deleteMany({ actor: { $in: [TEST_NAME_1, TEST_NAME_2] } });
        if (createdProjectId) {
          await Project.deleteOne({ _id: createdProjectId });
        }
        await User.deleteMany({ email: { $in: [TEST_EMAIL_1, TEST_EMAIL_2] } });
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
