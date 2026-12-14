# SignalDesk

SignalDesk is a small incident triage board for cloud engineering teams. It gives responders one place to record incidents, spot high severity work, and move each item through a clear response status.

## Features

- Create incidents with a title, affected service, severity, and optional description.
- View the incident feed, search it, and filter by response status.
- Update an incident through Open, Investigating, and Resolved.
- Validate required fields and show API or connection errors clearly.
- Persist incident data in MongoDB.

## Stack and structure

- React + Vite frontend (`client/`)
- Node.js + Express REST API (`server/`)
- MongoDB + Mongoose model (`server/src/models/`)

The browser calls the Express API at `/api/incidents`. Express validates requests and uses the Mongoose model to read and write MongoDB records.

## Run locally

Requirements: Node.js 20 or newer and MongoDB running locally or a MongoDB Atlas connection string.

1. Install dependencies from the project root:

   ```bash
   npm install
   npm install --prefix client
   npm install --prefix server
   ```

2. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your MongoDB connection string.

3. Start the API and frontend together:

   ```bash
   npm run dev
   ```

4. Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The API runs on `http://localhost:5000`.

To build the frontend for production, run `npm run build` from the root. The API health endpoint is `GET /api/health`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/incidents` | List incidents; accepts `status` and `severity` query filters |
| POST | `/api/incidents` | Create an incident |
| PATCH | `/api/incidents/:id/status` | Update an incident's status |
| GET | `/api/health` | Check API and database connection state |

## Code0 development notes

The assessment asks for 3–5 real Code0-assisted activities. Fill this section with what you actually did, what you checked yourself, and the result. Do not list suggestions you did not use or verify.

1. **Activity:** [What you asked Code0 to help with.]  
   **My verification:** [How you reviewed or tried the result.]  
   **Outcome:** [What changed or what you learned.]
2. **Activity:** [Add a second real example.]  
   **My verification:** [Your check.]  
   **Outcome:** [Result.]
3. **Activity:** [Add a third real example.]  
   **My verification:** [Your check.]  
   **Outcome:** [Result.]

## Known limitations

- There is no authentication or user/role management.
- Incident history and collaboration features are not included.
- The dashboard is intended as an assessment-sized prototype, not an on-call alerting system.

## Code0 development notes

### 1. Trace incident creation

- **Activity:** Asked Code0 to trace incident creation from the React form through Express to Mongoose.
- **How it helped:** It mapped the request flow and the validation points.
- **My verification:** I checked the form, route, model, and global error handler. I found that Code0’s summary misstated how Mongoose validation errors were handled: at that point, route-level validation returned 400, while Mongoose validation errors reached the global handler and returned 500.
- **Outcome:** I corrected my understanding of the error paths. No code was changed during this review.

### 2. Review incident status errors

- **Activity:** Asked Code0 to review the incident status endpoint’s error paths.
- **How it helped:** It explained the responses for invalid IDs, invalid statuses, missing incidents, and unexpected errors.
- **My verification:** I checked the route and global error handler.
- **Outcome:** Confirmed invalid IDs and statuses return 400, missing incidents return 404, and unexpected errors return 500. No code was changed during this review.

### 3. Review oversized incident fields

- **Activity:** Asked Code0 what happens when an incident title or description exceeds the schema’s length limit.
- **How it helped:** It traced the validation error from Mongoose to the global error handler and identified that it returned 500.
- **My verification:** I checked the route, Mongoose schema, and error handler.
- **Outcome:** I updated the error handler to return 400 for Mongoose validation errors, then confirmed that a 101-character title receives HTTP 400.

## Manual verification

- Created an incident, changed its status to Investigating, refreshed the page, and confirmed that the incident and status persisted.
- Searched for an incident by service.
- Sent a POST request with a whitespace-only title and confirmed the API returned HTTP 400.
- Sent a POST request with a 101-character title and confirmed the API returned HTTP 400.

## Build

- `npm run build` completed successfully with Vite.

## Known limitations

- The app has no authentication or user/role management.
- The incident list is limited to 100 records and has no pagination.
- There is no incident history or collaboration feature.
- The dashboard is an assessment prototype, not a production on-call alerting system.