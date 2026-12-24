# Civic Valley — Frontend

Web app for the Crowdsourced City Issue Reporter (Civic Valley): residents of the Kathmandu Valley report civic issues, follow their progress, and staff and administrators manage them.

The API is provided by [CrowdsourcedCityIssueReporter-Backend](https://github.com/Avinto-Foundation/CrowdsourcedCityIssueReporter-Backend).

## Tech Stack

- React 19 and TypeScript
- Vite
- React Router
- Tailwind CSS, with the Civic Valley design tokens
- Manrope and Noto Sans Devanagari fonts (self-hosted), lucide icons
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
├── assets/          # Images bundled with the app
├── components/
│   ├── auth/        # Login and register page frame, resend verification email
│   ├── forms/       # Text and password fields, form messages, submit button
│   ├── home/        # Homepage sections
│   ├── issues/      # Issue cards and status badges
│   └── layout/      # Header, footer, navigation, account links, language and calendar switches
├── i18n/            # i18next setup and English/Nepali translations
├── lib/             # API client, backend calls, session, form validation, types, dates, preferences
├── pages/           # Route pages
├── test/            # Test setup, API mocks and an app renderer
├── App.tsx          # Routes
└── main.tsx         # Entry point
```

## Design

The interface follows the Civic Valley homepage design made in Google Stitch. Its colours, type sizes, spacing and corner radii are defined as Tailwind tokens in `src/index.css`, so components use the design's names, for example `bg-warm-ivory`, `text-terracotta-deep`, `text-headline-lg`, `p-gutter-lg` and `rounded-base`. Text colours on their backgrounds meet WCAG AA contrast (at least 4.5:1).

## Image Credits

All photos are real photographs from the [WordPress.org Photo Directory](https://wordpress.org/photos/), where every photo is released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (no copyright, free to use without attribution). They were cropped and converted to WebP for the site, and the three district photos were given the same brightness and colour balance so they match. No AI-generated images are used.

| File | Shows | Source |
| --- | --- | --- |
| `src/assets/hero-kathmandu-valley.webp` | Kathmandu Valley seen from above | [WordPress.org Photo Directory](https://wordpress.org/photos/photo/81665c1c21/) |
| `src/assets/district-kathmandu.webp` | Kasthamandap, Kathmandu Durbar Square | [WordPress.org Photo Directory](https://wordpress.org/photos/photo/34765961e4/) |
| `src/assets/district-lalitpur.webp` | Patan Museum, Patan Durbar Square, Lalitpur | [WordPress.org Photo Directory](https://wordpress.org/photos/photo/20664cb676/) |
| `src/assets/district-bhaktapur.webp` | Bhaktapur Durbar Square | [WordPress.org Photo Directory](https://wordpress.org/photos/photo/9967ef601e/) |

When adding images, use your own photos or ones with a CC0 or public domain licence, and add them to this table.

## Conventions

- **API calls** go through `apiFetch` in `src/lib/api.ts`. It sends cookies, adds the CSRF token to POST, PUT, PATCH and DELETE requests, refreshes an expired login once, retries GET requests that cannot connect, and throws an `ApiError` with the response status and body. Calls for each part of the backend live in their own module, such as `src/lib/issues.ts`, and components load data with the `useAsync` hook.
- **Accessibility**: pages keep the skip link, landmarks and heading order from the layout; buttons that toggle show their state with `aria-pressed` or `aria-expanded`; decorative images and icons are hidden from screen readers.
- **Login state**: `SessionProvider` in `src/lib/session.tsx` asks the backend for the profile when the app starts and keeps the logged-in user. Use `useSession()` to read `user` (null for guests) and `ready`, and call `signIn` after a successful login or `signOut` to log out. Account calls are in `src/lib/auth.ts`. To send a guest to the login page and back, link to `/login` with `state={{ from: '/the-page' }}`.
- **Forms** use `TextField` and `PasswordField` from `src/components/forms/`, which link each error and hint to its input. Check the form before sending it (rules in `src/lib/validation.ts`), move focus to the first field with an error (`focusFirstError`), and turn backend errors into field messages with `errorsFromRequest` from `src/lib/formErrors.ts`, which also translates known backend messages into Nepali.
- **Dates**: the API returns UTC timestamps. Show them with `formatDate` from `src/lib/dates.ts`, which uses Nepal Time and the user's calendar choice (Bikram Sambat by default, or AD). Send dates to the API as Nepal Time `YYYY-MM-DD`, for example from `nepalToday()`.
- **Text**: every visible string comes from `src/i18n/locales/en.json` and `ne.json`; add keys to both files.
- **Preferences**: the interface language and calendar are saved on the device.
- **Tests** run in UTC, so date code is not tested only in the developer's own time zone.
