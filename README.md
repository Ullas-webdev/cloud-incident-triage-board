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
