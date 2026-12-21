# DevTrack

DevTrack is a collaborative MERN-stack bug and issue management platform designed for small software development teams. It replaces scattered bug reports from chat apps, emails, and spreadsheets with a centralized, database-backed workflow featuring dashboards, a Kanban board, issue details, comments, activity history, and CSV exports.

## Features

- **Overview Dashboard**: Live KPI cards (Total, Open, In Progress, Resolved, Needs Attention) that double as quick filters, a workflow health bar chart, a priority breakdown, a Needs Attention list for overdue & high-priority issues, and recent updates.
- **All Issues (List View)**: Search across title, description, labels, assignee, reporter, and `#ID`. Combine filters for Type, Status, Priority, and Assignee, plus sorting by recently updated, newest, oldest, highest priority, or due date.
- **Kanban Board**: Drag-and-drop workflow board across `Open`, `In Progress`, and `Resolved` columns with quick arrow buttons for keyboard/mobile accessibility and per-column issue creation.
- **Real-World Issue Fields**: Track issue **type** (`Bug`, `Feature`, `Task`, `Improvement`), **priority** (`Low`, `Medium`, `High`), **status**, **assignee**, **reporter**, **environment** (`Production`, `Staging`, `Development`, `Local`), **labels**, **due date** (with automatic overdue detection), and **steps to reproduce** for bugs.
- **Collaboration & Audit Trail**: Slide-over issue detail drawer with inline status/priority/type/assignee updates, **comments**, and an automatic **activity timeline** recording every change.
- **Lightweight Team Switcher**: Switch the active team member ("Acting as") or add new members from the sidebar without blocking on login setup. Attribution persists in `localStorage`.
- **CSV Export**: Download the currently filtered issue list as a CSV file for sprint reviews and stakeholder reporting.
- **REST API Validation & Security**: Express 5, Mongoose, `express-validator`, Helmet, CORS, ObjectId validation, and structured error handling.

## Technology

- **Frontend**: React 19, Vite, Axios, Lucide React, CSS.
- **Backend**: Node.js, Express 5, Mongoose, `express-validator`, Helmet, CORS.
- **Database**: MongoDB (including MongoDB Atlas).

## AI-Assisted Development – Code0

Code0 was used during the development and review of DevTrack as an AI engineering assistant.

### 1. Backend Foundation
Used Code0 to establish the initial Express.js backend foundation, including:
- Express server setup
- MongoDB connection configuration
- Health-check API
- Error-handling middleware
- Basic backend project structure

### 2. Codebase Architecture Analysis
Used Code0 to inspect the existing MERN application and understand:
- Frontend and backend architecture
- API request flow
- Database models and relationships
- Controllers, routes and middleware
- Authentication and authorization implementation

### 3. Security Review
Used Code0's review capabilities to investigate:
- Unauthenticated API access
- Notification ownership and privacy
- Project membership enforcement

The review identified potential access-control weaknesses and suggested minimal corrective measures.

### 4. Independent Verification
Reviewed Code0's findings against the existing source code and examined the proposed security improvements. The latest security changes were not fully verified because the MongoDB Atlas authentication check failed.



## Project layout

```text
client/
  src/
    components/
      DashboardOverview.jsx
      IssueDetailDrawer.jsx
      IssueModal.jsx
      IssueTable.jsx
      IssueTypeBadge.jsx
      KanbanBoard.jsx
    services/issues.js
    utils/issues.js
    App.jsx
    App.css
    index.css
  vite.config.js
server/
  config/db.js
  controllers/
  middleware/
  models/Issue.js
  routes/
  index.js
  seed.js
  .env.example
```

## Setup and run

1. Configure the backend environment:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

   Edit `server\.env` and set `MONGODB_URI` to your MongoDB connection string.

2. Install dependencies:

   ```powershell
   cd server
   npm install
   cd ..\client
   npm install
   ```

3. *(Optional)* Seed realistic sample issues into MongoDB:

   ```powershell
   cd server
   npm run seed
   ```

   To replace existing issues with the sample dataset, run `node seed.js --force`.

4. Start backend and frontend in separate terminals:

   ```powershell
   cd server
   npm run dev
   ```

   ```powershell
   cd client
   npm run dev
   ```

5. Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to `http://localhost:5000`.

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | MongoDB connection health check (`200` when connected, `503` otherwise). |
| `GET` | `/api/issues/stats` | Aggregated counts by status, priority, type, high-priority open, and overdue. |
| `GET` | `/api/issues` | List issues. Query params: `search`, `status`, `priority`, `type`, `assignee`, `label`, `sort`. |
| `GET` | `/api/issues/:id` | Retrieve a single issue with comments and activity. |
| `POST` | `/api/issues` | Create a new issue (auto-records creation activity). |
| `PATCH` | `/api/issues/:id` | Update issue fields (auto-records change activity). |
| `DELETE` | `/api/issues/:id` | Delete an issue (`204 No Content`). |
| `POST` | `/api/issues/:id/comments` | Add a comment (`author`, `text`). |
| `DELETE` | `/api/issues/:id/comments/:commentId` | Remove a comment. |

## Verification

```powershell
# Frontend lint and production build
npm --prefix client run lint
npm --prefix client run build

# Backend syntax check
node --check server/index.js
```

## Notes

- Authentication/RBAC and multi-project workspaces are not yet implemented; the sidebar "Acting as" switcher provides lightweight team attribution for small teams out of the box.
- Make sure `server/.env` is kept out of version control and never committed with real credentials.
