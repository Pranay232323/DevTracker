require("dotenv").config();
const mongoose = require("mongoose");
const connectDatabase = require("./config/db");
const User = require("./models/User");
const Project = require("./models/Project");
const Issue = require("./models/Issue");
const Notification = require("./models/Notification");

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

async function seed() {
  const force = process.argv.includes("--force");
  await connectDatabase();

  const existingIssues = await Issue.countDocuments();
  if (existingIssues > 0 && !force) {
    console.log(`Database already has ${existingIssues} issues. Run with --force to replace them.`);
    await mongoose.disconnect();
    return;
  }

  if (force) {
    await Promise.all([
      Notification.deleteMany({}),
      Issue.deleteMany({}),
      Project.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  // Ensure demo team users exist
  const userDefs = [
    { name: "Pranay", email: "pranay@devtrack.dev", password: "password123", role: "Admin", title: "Lead Developer", avatarColor: "#6256cf" },
    { name: "Ananya", email: "ananya@devtrack.dev", password: "password123", role: "Member", title: "Backend Engineer", avatarColor: "#3b82f6" },
    { name: "Rohan", email: "rohan@devtrack.dev", password: "password123", role: "Member", title: "Full-Stack Developer", avatarColor: "#10b981" },
    { name: "Meera", email: "meera@devtrack.dev", password: "password123", role: "Member", title: "QA Engineer", avatarColor: "#f59e0b" },
  ];

  const users = [];
  for (const def of userDefs) {
    let user = await User.findOne({ email: def.email });
    if (!user) user = await User.create(def);
    users.push(user);
  }
  const ownerId = users[0]._id;
  const memberIds = users.map((u) => u._id);

  // Create projects
  const projectDefs = [
    { name: "Web Platform", key: "WEB", description: "Main customer-facing React web application.", color: "#6256cf", nextIssueNumber: 4 },
    { name: "Mobile App", key: "MOB", description: "Responsive mobile views and PWA experience.", color: "#0ea5e9", nextIssueNumber: 2 },
    { name: "Core API", key: "API", description: "Node.js, Express, and MongoDB backend services.", color: "#10b981", nextIssueNumber: 3 },
  ];

  const projectMap = {};
  for (const def of projectDefs) {
    let project = await Project.findOne({ key: def.key });
    if (!project) project = await Project.create({ ...def, owner: ownerId, members: memberIds });
    projectMap[def.key] = project;
  }

  const sampleIssues = [
    {
      project: projectMap.WEB._id,
      issueKey: "WEB-1",
      title: "Login button does not respond on Safari",
      description:
        "Clicking the primary Sign In button on the login screen fails to trigger authentication on Safari 17+.",
      type: "Bug",
      priority: "High",
      status: "Open",
      assignee: "Pranay",
      reporter: "Meera",
      environment: "Production",
      labels: ["auth", "frontend", "urgent"],
      stepsToReproduce:
        "1. Open the login page in Safari\n2. Enter a valid email and password\n3. Click 'Sign In'\n4. Observe no network request is fired.",
      dueDate: daysFromNow(-1),
      comments: [
        { author: "Meera", text: "Reproduced on macOS Sonoma and iOS 17. Seems tied to form submit handling." },
        { author: "Pranay", text: "Investigating the button type and submit event listener now." },
      ],
      activity: [
        { actor: "Meera", action: "created this bug with High priority" },
        { actor: "Meera", action: "assigned issue to Pranay" },
        { actor: "Pranay", action: "added a comment" },
      ],
    },
    {
      project: projectMap.WEB._id,
      issueKey: "WEB-2",
      title: "Registration page accepts invalid email formats",
      description:
        "Users can submit the registration form with malformed emails like 'john@' or 'test..com' without seeing a validation error.",
      type: "Bug",
      priority: "High",
      status: "In Progress",
      assignee: "Ananya",
      reporter: "Rohan",
      environment: "Staging",
      labels: ["auth", "validation"],
      stepsToReproduce:
        "1. Navigate to /register\n2. Type 'john@' into the Email field\n3. Submit the form\n4. Backend returns 201 instead of 400.",
      dueDate: daysFromNow(2),
      comments: [
        { author: "Ananya", text: "Adding strict validation on both client and express-validator schema." },
      ],
      activity: [
        { actor: "Rohan", action: "created this bug with High priority" },
        { actor: "Ananya", action: "changed status from Open to In Progress" },
      ],
    },
    {
      project: projectMap.WEB._id,
      issueKey: "WEB-3",
      title: "Add CSV export for weekly sprint reports",
      description:
        "Project managers need a one-click CSV download of the currently filtered issues to share in weekly status reviews.",
      type: "Feature",
      priority: "Low",
      status: "Resolved",
      assignee: "Pranay",
      reporter: "Meera",
      environment: "Production",
      labels: ["export", "reporting"],
      dueDate: daysFromNow(-2),
      activity: [
        { actor: "Meera", action: "created this feature with Low priority" },
        { actor: "Pranay", action: "changed status from Open to Resolved" },
      ],
    },
    {
      project: projectMap.MOB._id,
      issueKey: "MOB-1",
      title: "Mobile layout overflows horizontally on 375px screens",
      description:
        "The issue table and filter controls cause horizontal page scroll on iPhone SE and small Android devices.",
      type: "Bug",
      priority: "Medium",
      status: "In Progress",
      assignee: "Meera",
      reporter: "Ananya",
      environment: "Development",
      labels: ["mobile", "ui", "css"],
      stepsToReproduce:
        "1. Open DevTools mobile viewport at 375x667\n2. Open All Issues page\n3. Scroll right to observe overflow.",
      dueDate: daysFromNow(1),
      activity: [
        { actor: "Ananya", action: "created this bug with Medium priority" },
        { actor: "Meera", action: "changed status from Open to In Progress" },
      ],
    },
    {
      project: projectMap.API._id,
      issueKey: "API-1",
      title: "Dashboard takes over 5 seconds to load",
      description:
        "When the issue list grows beyond 100 entries, initial dashboard rendering slows down significantly due to unindexed queries.",
      type: "Improvement",
      priority: "Medium",
      status: "Open",
      assignee: "Rohan",
      reporter: "Pranay",
      environment: "Production",
      labels: ["performance", "backend"],
      dueDate: daysFromNow(5),
      activity: [{ actor: "Pranay", action: "created this improvement with Medium priority" }],
    },
    {
      project: projectMap.API._id,
      issueKey: "API-2",
      title: "Filter API returns stale counts after status update",
      description:
        "After patching an issue status from Open to Resolved, the stats endpoint briefly returned the cached count.",
      type: "Bug",
      priority: "High",
      status: "Resolved",
      assignee: "Rohan",
      reporter: "Pranay",
      environment: "Staging",
      labels: ["api", "backend"],
      dueDate: daysFromNow(-3),
      comments: [{ author: "Rohan", text: "Fixed by computing stats directly from MongoDB on request." }],
      activity: [
        { actor: "Pranay", action: "created this bug with High priority" },
        { actor: "Rohan", action: "changed status from Open to In Progress" },
        { actor: "Rohan", action: "changed status from In Progress to Resolved" },
      ],
    },
  ];

  const inserted = await Issue.insertMany(sampleIssues);

  await Notification.insertMany([
    {
      recipient: "Pranay",
      actor: "Meera",
      issue: inserted[0]._id,
      issueKey: "WEB-1",
      issueTitle: inserted[0].title,
      message: "Meera assigned you to WEB-1: Login button does not respond on Safari",
    },
    {
      recipient: "Ananya",
      actor: "Rohan",
      issue: inserted[1]._id,
      issueKey: "WEB-2",
      issueTitle: inserted[1].title,
      message: "Rohan assigned you to WEB-2: Registration page accepts invalid email formats",
    },
  ]);

  console.log(`Seeded ${users.length} users, ${projectDefs.length} projects, and ${inserted.length} issues.`);
  console.log("Demo login: pranay@devtrack.dev / password123");
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("Failed to seed database:", error);
  process.exitCode = 1;
});
