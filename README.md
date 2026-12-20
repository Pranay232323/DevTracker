# DevTrack

DevTrack is a lightweight issue-tracking workspace for small software teams. It brings issue creation, prioritization, status updates, search, and a live dashboard together in one place, backed by MongoDB.

## Features

- Dashboard counts for total, open, in-progress, and resolved issues.
- Create, view, edit, and delete issues with required title and description.
- Set Low, Medium, or High priority and Open, In Progress, or Resolved status.
- Search by title and combine search with status and priority filters.
- Update status directly from the issue list.
- Responsive layout, loading and empty states, error messages, and save feedback.
- REST API validation, ObjectId checks, not-found handling, Helmet, and configurable CORS.

## Technology

- Frontend: React 19, Vite, Axios, Lucide React, CSS.
- Backend: Node.js, Express 5, Mongoose, express-validator, Helmet, and CORS.
- Database: MongoDB (including MongoDB Atlas).

## Project layout

```text
client/
  src/
    services/issues.js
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
  .env.example
```

## Requirements and setup

Use a Node.js release supported by the installed Vite version and have access to a MongoDB database.

1. Configure the backend environment:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

   Edit `server\.env` and set `MONGODB_URI` to your MongoDB connection string. The example uses `PORT=5000` and `CORS_ORIGIN=http://localhost:5173`. Do not commit credentials.

2. Install dependencies:

   ```powershell
   cd server
   npm install
   cd ..\client
   npm install
   ```

3. Run the backend and frontend in separate terminals:

   ```powershell
   cd server
   npm run dev
   ```

   ```powershell
   cd client
   npm run dev
   ```

4. Open the Vite URL shown in the frontend terminal (normally `http://localhost:5173`). The Vite development server proxies `/api` requests to `http://localhost:5000`.

For deployments where the API is not served from the same origin, set the frontend `VITE_API_URL` environment variable to the API base URL (for example, `https://api.example.com/api`).

## API

All issue endpoints return JSON except successful deletion (`204 No Content`). Invalid input returns `400`, invalid IDs return `400`, and missing issues return `404`. Server errors are reported as a generic `500` message.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | MongoDB connection health; returns `200` when connected and `503` otherwise. |
| `GET` | `/api/issues` | List issues, newest update first. Optional query parameters: `search`, `status`, `priority`. |
| `GET` | `/api/issues/:id` | Retrieve one issue. |
| `POST` | `/api/issues` | Create an issue with `title` and `description`; optional `priority` and `status`. |
| `PATCH` | `/api/issues/:id` | Update one or more of `title`, `description`, `priority`, and `status`. |
| `DELETE` | `/api/issues/:id` | Delete an issue. |

Example create request:

```json
{
  "title": "Login form rejects valid email",
  "description": "The login form shows an error for a valid account.",
  "priority": "High",
  "status": "Open"
}
```

Allowed priorities are `Low`, `Medium`, and `High`. Allowed statuses are `Open`, `In Progress`, and `Resolved`. Issue records include MongoDB `_id`, `createdAt`, and `updatedAt` fields.

## Verification

From `client/`:

```powershell
npm run lint
npm run build
```

From `server/`:

```powershell
npm start
```

The server requires a valid `MONGODB_URI` and will fail to start if the database connection cannot be established. The health endpoint can then be checked at `http://localhost:5000/api/health`.

## Screenshots

Screenshots have not yet been captured.

## Known limitations

- This MVP has no authentication or team/assignee management.
- MongoDB availability and a configured connection string are required for all issue data.
- There is no automated backend test suite yet.

## Future improvements

- Add user accounts and team workspaces.
- Add assignees, labels, comments, and pagination.
- Add automated API tests and deployment configuration.
