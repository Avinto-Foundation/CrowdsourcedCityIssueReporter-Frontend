# Civic Valley — Frontend

Web app for the Crowdsourced City Issue Reporter (Civic Valley): residents of the Kathmandu Valley report civic issues, follow their progress, and staff and administrators manage them.

The API is provided by [CrowdsourcedCityIssueReporter-Backend](https://github.com/Avinto-Foundation/CrowdsourcedCityIssueReporter-Backend).

## Tech Stack

- React 19 and TypeScript
- Vite
- React Router
- Tailwind CSS
- i18next (English and Nepali)
- nepali-date-converter (Bikram Sambat dates)
- Vitest and Testing Library
- oxlint

## Getting Started

Requirements: Node.js 20 or later, and the backend running locally (default `http://127.0.0.1:8000`).

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173`. In development, requests to `/api` are proxied to the Django server, so the login cookies work without extra setup.

### Environment variables

Copy `.env.example` to `.env` only if you need to change the defaults:

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_URL` | Base URL of the API, for a deployed backend | `/api` (proxied in development) |
| `VITE_BACKEND_URL` | Django server used by the development proxy | `http://127.0.0.1:8000` |

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm test` | Run the tests once |
| `npm run test:watch` | Run the tests in watch mode |
| `npm run typecheck` | Check TypeScript types |
| `npm run lint` | Lint the code |
| `npm run build` | Type-check and build for production into `dist/` |

## Project Structure

```text
src/
├── components/   # Shared UI components
├── i18n/         # i18next setup and English/Nepali translations
├── lib/          # API client, date helpers, user preferences
├── pages/        # Route pages
├── test/         # Test setup
├── App.tsx       # Routes
└── main.tsx      # Entry point
```

## Conventions

- **API calls** go through `apiFetch` in `src/lib/api.ts`. It sends cookies, adds the CSRF token to POST, PUT, PATCH and DELETE requests, refreshes an expired login once, and throws an `ApiError` with the response status and body.
- **Dates**: the API returns UTC timestamps. Show them with `formatDate` from `src/lib/dates.ts`, which uses Nepal Time and the user's calendar choice (Bikram Sambat by default, or AD). Send dates to the API as Nepal Time `YYYY-MM-DD`, for example from `nepalToday()`.
- **Text**: every visible string comes from `src/i18n/locales/en.json` and `ne.json`; add keys to both files.
- **Preferences**: the interface language and calendar are saved on the device.
- **Tests** run in UTC, so date code is not tested only in the developer's own time zone.
