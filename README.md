# Civic Valley — Frontend

Web app for the Crowdsourced City Issue Reporter (Civic Valley): residents of the Kathmandu Valley report civic issues, follow their progress, and staff and administrators manage them.

The API is provided by [CrowdsourcedCityIssueReporter-Backend](https://github.com/Avinto-Foundation/CrowdsourcedCityIssueReporter-Backend).

## Tech Stack

- React 19 and TypeScript
- Vite
- React Router
- Tailwind CSS, with the Civic Valley design tokens
- Martel and Mukta fonts (self-hosted, Latin and Devanagari), lucide icons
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
├── components/
│   ├── auth/        # Login and register page frame, resend verification email
│   ├── forms/       # Text, password and drop-down fields, error and form messages, submit button
│   ├── home/        # Homepage sections, including the ward finder and the report register
│   ├── issues/      # Issue cards, status badges and status colours
│   ├── layout/      # Header, footer, navigation, account links, language and calendar switches
│   └── ui/          # Shared buttons, links and the homepage section frame
├── assets/          # Hero photograph (WebP, two sizes)
├── i18n/            # i18next setup and English/Nepali translations
├── lib/             # API client, backend calls, session, form validation, types, dates, preferences
├── pages/           # Route pages
├── test/            # Test setup, API mocks and an app renderer
├── App.tsx          # Routes
└── main.tsx         # Entry point
```

## Design

The look is calm and public-service first, with the valley itself as the one strong image: a photograph of Patan Durbar Square opens the homepage and frames the login and register pages. Colours, type sizes, spacing and corner radii are Tailwind tokens in `src/index.css`. Use their names in components, for example `bg-paper`, `text-ink`, `text-teal`, `bg-brick`, `font-serif`, `text-headline-lg` and `rounded-lg`, rather than raw colour values.

- **Colour:** each colour has one job.
  - Deep teal (`teal`, `#0F5C63`): headings, links, and whatever is selected (the current page, the language and calendar switches, the register's district tabs). The dark footer uses `teal-deep`.
  - Newar brick red (`brick`, `#B4472C`), the colour of the valley's brick houses and temples: main actions only, such as "Report an issue" and "Continue", with white text.
  - Wine red (`wine`, `#9F1D2A`): errors only, always with a warning icon, so an error never looks like a brick button and never relies on colour alone.
  - Marigold, iris and leaf: issue status only.
  - Charcoal and cool greys for text (`ink`, `body`, `muted`) and white and light grey backgrounds (`surface`, `paper`, `subtle`, `line`).

  Text colours meet WCAG AA contrast (at least 4.5:1) on their backgrounds; white text on the photo sits on a dark shade.
- **Type:** Martel (serif, Latin and Devanagari) for page and section headings, the figures and the logo; Mukta for everything else. Both are self-hosted and cover English and Nepali. Buttons, links and headings use sentence case.
- **Layout:** the homepage hero carries the headline, the "Where is the problem?" ward finder and the live figures on the photo. Below it, the report register and the categories use the same card (one rounded box with shared dividers), the report steps are one connected track, and the footer is dark to close the page.
- **Icons:** lucide line icons only where they do a job: form controls (drop-down arrow, show password), the loader, the menu button, the warning icon on every error, and the arrow on a card that opens. No decorative icons: categories show live report counts, the report steps are numbered in their status colours (`STATUS_PILL` in `src/components/issues/statusStyles.ts`), and buttons and links carry no arrows.
- **Shape:** buttons and inputs use `rounded-sm` (4px), cards and panels use `rounded-lg` (8px), and status labels and icon circles are fully rounded.
- **Bilingual details:** the logo shows the name in both scripts, as on public signs in Nepal, and reports show a register number, like an entry in a ward office register.
- **Shared pieces:** `ButtonLink`, `buttonClass` and `textLinkClass` (`src/components/ui/`) for every button and link; `Section` for the heading and spacing of each homepage section; `TextField`, `PasswordField` and `SelectField` for form fields, and `ErrorMessage` for every error (`src/components/forms/`); `StatusBadge` and `statusStyles.ts` for status colours.

### Images

- **Hero photo:** "The Patan Durbar Square" by Volker Meyer, from [Pexels](https://www.pexels.com/photo/the-patan-durbar-square-12857684/), used under the [Pexels licence](https://www.pexels.com/license/) (free to use, no permission needed). Resized to WebP in `src/assets/patan-durbar-square-1280.webp` and `-2400.webp`.

When adding images, use your own photos or ones whose licence allows use without permission (CC0, public domain, Pexels or Unsplash), and list them here with their source.

## Conventions

- **API calls** go through `apiFetch` in `src/lib/api.ts`. It sends cookies, adds the CSRF token to POST, PUT, PATCH and DELETE requests, refreshes an expired login once, retries GET requests that cannot connect, and throws an `ApiError` with the response status and body. Calls for each part of the backend live in their own module, such as `src/lib/issues.ts`, and components load data with the `useAsync` hook.
- **Accessibility**: pages keep the skip link, landmarks and heading order from the layout; buttons that toggle show their state with `aria-pressed` or `aria-expanded`; decorative images and icons are hidden from screen readers.
- **Login state**: `SessionProvider` in `src/lib/session.tsx` asks the backend for the profile when the app starts and keeps the logged-in user. Use `useSession()` to read `user` (null for guests) and `ready`, and call `signIn` after a successful login or `signOut` to log out. Account calls are in `src/lib/auth.ts`. To send a guest to the login page and back, link to `/login` with `state={{ from: '/the-page' }}`.
- **Email verification**: the backend emails a link to `/verify-email?token=…` (built from its `FRONTEND_URL`). `VerifyEmailPage` sends the token to the API and shows whether the email is verified; an expired or invalid link offers to send a new one with `ResendVerification`.
- **Password reset**: `/forgot-password` asks for an email address and always gives the same answer, so it never reveals who has an account. The backend emails a link to `/reset-password?uid=…&token=…`; `ResetPasswordPage` sends both with the new password. The link works for 1 hour and once, and a successful reset logs the account out everywhere.
- **Forms** use `TextField` and `PasswordField` from `src/components/forms/`, which link each error and hint to its input. Check the form before sending it (rules in `src/lib/validation.ts`), move focus to the first field with an error (`focusFirstError`), and turn backend errors into field messages with `errorsFromRequest` from `src/lib/formErrors.ts`, which also translates known backend messages into Nepali.
- **Dates**: the API returns UTC timestamps. Show them with `formatDate` from `src/lib/dates.ts`, which uses Nepal Time and the user's calendar choice (Bikram Sambat by default, or AD). Send dates to the API as Nepal Time `YYYY-MM-DD`, for example from `nepalToday()`.
- **Text**: every visible string comes from `src/i18n/locales/en.json` and `ne.json`; add keys to both files.
- **Preferences**: the interface language and calendar are saved on the device.
- **Tests** run in UTC, so date code is not tested only in the developer's own time zone.
