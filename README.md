# SignalDesk — Cloud Incident Triage Board

SignalDesk is a lightweight full-stack incident triage board built with the MERN stack for cloud engineering teams. It provides responders with one workspace to log production incidents, track severity and affected services, inspect incident details, and move incidents cleanly through **Open**, **Investigating**, and **Resolved** states.

**Live Demo:** https://cloud-incident-triage-board-client.vercel.app/  
*(Note: The Express API is hosted on Render's free tier, so the first request after idle may take ~30 seconds to wake up.)*

## Features and functionality

- **Create, inspect, edit, and delete incidents:** Log incidents with a title (max 100 chars), affected service (max 60 chars), severity (`Low`, `Medium`, `High`, `Critical`), optional responder assignee (max 40 chars), and optional description (max 500 chars); click any incident row to view full details, edit fields, or delete with confirmation.
- **Response timeline & responder notes:** Every incident tracks an audit timeline (initial creation, status transitions, and custom responder triage notes posted via `POST /api/incidents/:id/notes`).
- **Triage workflow, sorting, filtering & CSV export:** Update incident status directly from the feed or detail modal, filter by status tabs (`All incidents`, `Open`, `Investigating`, `Resolved`), filter by severity or service, sort by newest/severity/updated time, search across fields and IDs, export filtered incidents to CSV, or load sample cloud incidents on an empty board.
- **Workspace views (`Incidents`, `Overview`, `Services`):**
  - **Incidents:** Live summary metrics (`Active incidents`, `Critical severity`, `Resolved incidents` with resolution rate & average resolution time) and the interactive triage feed.
  - **Overview:** Status distribution, severity mix, resolution rate & Mean Time to Resolve (MTTR), live `/api/health` connection details, and recent incident activity.
  - **Services:** Aggregated directory of affected services with active/critical/resolved counts and quick filtering or incident reporting per service.
- **Live health & keyboard shortcuts:** Checks `GET /api/health` to display live API/MongoDB status in the sidebar and footer, supports `Ctrl/Cmd + K` (command menu) and `Ctrl/Cmd + F` (search focus), and surfaces API validation errors directly inside modals and banners.
- **Validation & error handling:** Express route guards and Mongoose schema validation reject blank titles/services, invalid severities/statuses, invalid ObjectIds, malformed JSON payloads, and oversized fields with HTTP `400`, missing incidents with `404`, and unexpected failures with a generic HTTP `500`.

## Technologies used

- **MongoDB & Mongoose** (`mongoose` 8.x) — persistence and schema validation
- **Express.js** (`express` 4.x, `cors`, `dotenv`) — REST API and global error middleware
- **React.js & Vite** (`react` 18.x, `vite` 6.x, `lucide-react`) — responsive single-page frontend
- **Node.js** (v20+ / tested on v22.19.0, `concurrently`, `nodemon`) — runtime and local orchestration

## Application architecture

```text
client/ (React + Vite on :5173)
  └── src/App.jsx ──fetch(/api/*)──▶ server/ (Express API on :5000)
                                        ├── GET  /api/health
                                        └── /api/incidents
                                              ├── routes/incidents.js (input validation, CRUD & timeline notes)
                                              ├── models/Incident.js  (Mongoose incident & note schemas)
                                              ├── app.js              (Express app factory, CORS, JSON parser, error middleware)
                                              └── index.js            (MongoDB startup & HTTP bootstrap)
                                                    │
                                                    ▼
                                                 MongoDB
```

- **Frontend (`client/`):** Calls the Express REST API (default `http://localhost:5000/api`, configurable via `VITE_API_URL`), manages feed/overview/services views, and displays server validation errors inside the intake/edit modal as well as feed banners.
- **Backend (`server/`):** Connects to `MONGODB_URI` on startup (`serverSelectionTimeoutMS: 5000`), enforces CORS (defaulting to `localhost` and `127.0.0.1` ports `5173`/`4173`, or `CLIENT_ORIGIN`), caps JSON bodies at `20kb`, validates payloads at both route and schema layers, and maps `ValidationError`, `CastError`, and malformed JSON errors to HTTP `400`.

## Setup and installation

**Requirements:** Node.js 20 or newer and either a local MongoDB instance or a MongoDB Atlas connection string.

1. Clone the repository and install dependencies for the root, client, and server:

   ```bash
   git clone https://github.com/Ullas-webdev/cloud-incident-triage-board.git
   cd cloud-incident-triage-board
   npm install
   npm install --prefix client
   npm install --prefix server
   ```

2. Configure server environment variables:

   ```bash
   cp server/.env.example server/.env
   ```

   Update `server/.env` with your MongoDB connection string:

   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/signaldesk
   CLIENT_ORIGIN=http://localhost:5173
   ```

   *(Optional)* If running the API on a different host or port, set `VITE_API_URL` in `client/.env`.

## Instructions to run the application

Start both the Express API (`:5000`) and the Vite React frontend (`:5173`) from the project root:

```bash
npm run dev
```

Or run them separately:

```bash
npm run server   # Express API with nodemon
npm run client   # React + Vite dev server
```

Build the production frontend bundle:

```bash
npm run build
```

Start the production API server:

```bash
npm start
```

Run the automated backend schema and API test suite (`node --test`):

```bash
npm test
```

## API reference

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Report API (`ok` / `degraded`) and MongoDB (`connected` / `disconnected`) state (`200` / `503`) |
| `GET` | `/api/incidents` | List up to 100 newest incidents; accepts optional `status` and `severity` query filters |
| `POST` | `/api/incidents` | Validate and create a new incident with initial timeline entry (`201`) |
| `PATCH` | `/api/incidents/:id` | Update incident `title`, `service`, `severity`, `status`, `assignee`, or `description` |
| `PATCH` | `/api/incidents/:id/status` | Update an incident's response status and record a timeline event |
| `POST` | `/api/incidents/:id/notes` | Append a responder triage note to an incident's timeline (`201`) |
| `DELETE` | `/api/incidents/:id` | Delete an incident by MongoDB ObjectId |

## Screenshots and verification evidence

### Live SignalDesk dashboard

| Incidents triage feed (`API & MongoDB connected`) | Affected services directory (`Services` view) |
| --- | --- |
| ![SignalDesk live incidents feed](docs/screenshots/ui-incidents-feed.png) | ![SignalDesk services directory](docs/screenshots/ui-services-directory.png) |

### API validation verification (PowerShell)

Sending a `POST /api/incidents` request with a whitespace-only title returns HTTP `400 BadRequest` with `{"message":"Incident title and service are required."}`:

![POST /api/incidents whitespace title returns 400 BadRequest](docs/screenshots/api-whitespace-title-400.jpg)

### Code0-assisted flow tracing and code reviews

| Trace create-incident flow (`React -> Express -> Mongoose`) | Mongoose schema validation review |
| --- | --- |
| ![Code0 create flow trace](docs/screenshots/code0-create-flow-trace.jpg) | ![Code0 Mongoose schema review](docs/screenshots/code0-mongoose-schema-review.jpg) |

| Global error handler & validation chain | `PATCH /api/incidents/:id/status` error paths |
| --- | --- |
| ![Code0 error handler summary](docs/screenshots/code0-error-handler-summary.jpg) | ![Code0 PATCH status review](docs/screenshots/code0-patch-status-review.jpg) |

| Length-limit validation investigation (500 -> 400 fix) |
| --- |
| ![Code0 maxlength validation trace](docs/screenshots/code0-maxlength-validation-trace.jpg) |

## AI development experience (Code0)

I used the **Code0 VS Code extension** alongside manual code inspection and API testing to understand request flows, audit validation boundaries, and catch edge cases before finalizing the application. Rather than accepting explanations blindly, I cross-checked Code0's trace outputs directly against the React, Express, and Mongoose source files and verified API responses with live HTTP requests.

### Specific Code0-assisted tasks

1. **Trace incident creation (`React -> Express -> Mongoose`)**
   - **How Code0 helped:** Mapped the full request path from `createIncident` in `client/src/App.jsx` through `router.post('/')` in `server/src/routes/incidents.js` to `Incident.create()` in `server/src/models/Incident.js`.
   - **Independent verification:** Inspected the React form, Express route, Mongoose schema, and global error middleware. Noticed Code0's initial summary assumed Mongoose validation errors returned `400`, whereas at that point the global error handler returned `500` for them.
   - **Outcome:** Identified the discrepancy in error handling and used it to prioritize a proper `ValidationError` check.

2. **Review `PATCH /api/incidents/:id/status` error handling**
   - **How Code0 helped:** Audited all failure branches in the status update route: malformed ObjectIds, disallowed status strings, missing records (`null` from `findByIdAndUpdate`), and unexpected database exceptions.
   - **Independent verification:** Checked `mongoose.isValidObjectId(id)`, the `statuses` allowlist check, and the `404` guard in `server/src/routes/incidents.js`.
   - **Outcome:** Confirmed invalid IDs and statuses return `400`, missing incidents return `404`, and unexpected failures fall through to the generic `500` handler.

3. **Review Mongoose schema rules and oversized input handling**
   - **How Code0 helped:** Traced what happens when `title` exceeds 100 characters or `description` exceeds 500 characters, showing that Mongoose threw a `ValidationError` that reached the `500` global error middleware.
   - **Independent verification:** Checked `Incident.js` `maxlength` constraints and the Express error middleware (now in `server/src/app.js`), then updated the global handler to return `400` for `ValidationError` (as well as malformed JSON and `CastError`).
   - **Outcome:** Oversized fields and schema constraint violations now consistently return HTTP `400` with a clear validation message instead of `500`.

4. **Verify blank-field route validation via API request**
   - **How Code0 helped:** Highlighted the `!title?.trim() || !service?.trim()` route check prior to `Incident.create()`.
   - **Independent verification:** Executed a PowerShell `Invoke-RestMethod` `POST` request to `http://localhost:5000/api/incidents` with `{"title":" ","service":"Payments API","severity":"High"}`.
   - **Outcome:** Confirmed HTTP `400 BadRequest` with `{"message":"Incident title and service are required."}` (see screenshot above).

## Automated tests, manual verification & build checks

- **Backend schema & API tests (`npm test`):** `8/8` tests passing via Node's built-in `node --test` runner (`server/test/incidents.test.js`), verifying Mongoose schema constraints, `/api/health` (`200` / `503`), `400` validation errors (blank, non-string, invalid severity, malformed JSON, `ValidationError`), generic `500` error handling, `PATCH /:id/status` (`400`/`404`/`200`), `POST /:id/notes`, and `DELETE /:id`.
- **Frontend production build (`npm run build`):** Vite production bundle builds cleanly.
- **Syntax checks:** `node --check` passes on `server/src/app.js`, `server/src/index.js`, `server/src/models/Incident.js`, and `server/src/routes/incidents.js`.
- **Manual API check:** Verified whitespace-only title rejection via `Invoke-RestMethod` (`400 BadRequest`).

## Known limitations

- There is no user authentication or role-based access control.
- The `GET /api/incidents` feed returns up to the latest 100 records without pagination.
- Backend API tests mock Mongoose model persistence methods so they run offline without mutating the MongoDB Atlas database; live database persistence is verified manually when running `npm run dev`.
- The dashboard is designed as an assessment prototype rather than a production on-call alerting/paging system.
