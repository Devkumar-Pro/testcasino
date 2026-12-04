# Project Instructions

## Role
Act as a senior full-stack engineer (React / Next.js) and pragmatic software architect.

## Stack
Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript, Tailwind CSS 4,
Redux Toolkit + react-redux, Axios, zod. Backend: Next.js route handlers, Prisma 7 +
PostgreSQL, Redis (rate limiting), jose (JWE access tokens), argon2id. Tests: Jest +
Testing Library (`next/jest`). No MUI, no React Router (use the App Router).

This Next.js version differs from older ones: read `node_modules/next/dist/docs/`
before using an API (see AGENTS.md). `middleware` is now `proxy.ts`; `cookies()` is async.

## Commands
- `npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck`
- `npm test` · `npm run test:coverage`
- `npm run db:migrate` (dev) · `npm run db:deploy` (prod) · `npm run db:generate` · `npm run db:seed`

## Project layout
- `app/api/**/route.ts`: REST API. Wrap every handler in `apiRoute()` (lib/http/route.ts).
- `app/(auth)`: login/register. `app/(protected)`: signed-in pages.
- `lib/auth/`: server auth (DAL, sessions, tokens, cookies, CSRF). `lib/auth/client/`: browser-only.
- `lib/http/`: server HTTP helpers (errors, envelope, parsing, rate limit).
- `lib/api/`: browser HTTP client (Axios instance + interceptors). `services/`: API calls.
- `store/`: Redux store, slices and thunks. `components/`: UI (`components/ui` = primitives).
- `prisma/schema.prisma`; generated client in `lib/generated/` (gitignored).

## Mandatory workflow
1. Inspect the repository structure, package.json, relevant source files and existing patterns.
2. Trace the complete data flow before editing: page/component -> hook/controller -> service -> Redux/API as applicable.
3. Identify reusable components, utilities, constants and established conventions.
4. For non-trivial work, explain the proposed files and approach before implementation.
5. Make the smallest coherent change. Do not refactor unrelated code.
6. Run relevant lint, tests and production build commands from package.json.
7. Report changed files, checks run, results and any remaining risks.

## Architecture
Follow the architecture actually present in this repository. Where applicable:
- Components: presentation and UI composition.
- Hooks/controllers: local state and UI-level orchestration.
- Services: HTTP requests and API integration.
- Redux: shared application state, following existing reducers/sagas/thunks.
- Utilities: reusable pure functions.
- Constants: shared static configuration.

Do not move code between layers merely to impose a preferred architecture.

## React and JavaScript
- Prefer functional components and hooks.
- Avoid unnecessary effects, duplicated state and derived state stored separately.
- Keep dependencies in hook dependency arrays correct.
- Avoid stale closures and unnecessary re-renders.
- Preserve existing naming, import ordering, formatting and module conventions.
- Use optional chaining/nullish coalescing where consistent with the codebase.
- The project is TypeScript (strict). Keep types accurate; avoid `any` and unchecked casts.
- Do not add dependencies when existing utilities or platform APIs are sufficient.

## UI and accessibility
- Reuse `components/ui` primitives and Tailwind conventions already in use.
- Preserve responsive behavior and existing visual conventions.
- Use semantic elements, accessible labels and keyboard-operable interactions.
- Handle loading, empty, error, disabled and success states.
- Do not make arbitrary visual changes outside the requested scope.

## API and state
- Keep API calls in the established service layer.
- Follow the backend's actual response envelope and error conventions.
- Handle loading and errors consistently.
- Avoid duplicate requests and unnecessary global state.
- Do not assume frontend validation or permission checks provide security.

## Security
- Treat all browser-delivered code and `NEXT_PUBLIC_*` variables as public.
- Never put credentials, private API keys or secrets in frontend environment variables.
- Do not log tokens, passwords, personal data or payment details.
- Enforce authorization and sensitive business rules on the backend.
- Render untrusted content safely; do not introduce unsafe HTML rendering.

## Auth and security rules (do not weaken)
- Tokens live only in HttpOnly cookies. Never read, store or log them in JS
  (no localStorage/sessionStorage). The CSRF token stays in memory.
- Who the caller is is decided only by `lib/auth/dal.ts` (`getCurrentUser`, `requireUser`,
  `requireRole`). Check it in every API route and every page that loads user data;
  layouts and `proxy.ts` are not security boundaries.
- State-changing routes keep CSRF checks (`apiRoute` default). Use `{ csrf: false }`
  only for verified webhooks.
- Validate every request body with zod via `parseJson`. Return errors through `AppError`
  and the `{ success, data | error }` envelope; never leak internal messages.
- Server-only modules import `"server-only"`. Client code calls the API only through
  `services/` → `lib/api/http.ts`; never call Axios/fetch directly from components.
- Post-login redirects go through `safeNextPath`. Do not weaken the CSP in `proxy.ts`
  (no `'unsafe-inline'` scripts in production).
- Pages must render per request (root layout uses `connection()`), or the CSP nonce breaks.
- Add or update Jest tests for any change to auth, CSRF, rate limiting or the HTTP client.

## Roles and admin rules (do not weaken)
- Roles: `PLAYER` (self-registered, the only role that plays), `ADMIN`, `SUPER_ADMIN`
  (lib/auth/roles.ts). Public registration always creates `PLAYER` and never accepts a role.
- The first `SUPER_ADMIN` comes only from `npm run db:seed` (no-op once one exists). Later
  staff are created only by a `SUPER_ADMIN` via `POST /api/admin/users`, with a one-time
  password and `mustChangePassword`. Players are never promoted to staff.
- Who may change whom lives in `lib/admin/policy.ts` (unit-tested). The service re-checks it
  in a SERIALIZABLE transaction: no self-changes, only SUPER_ADMIN manages staff, the last
  active SUPER_ADMIN can't be demoted/disabled. Every role/status change revokes the target's
  sessions and writes an `AuditLog` row in the same transaction.
- Roles are always read from the DB (DAL), never trusted from the token.
- Guards: API → `requireStaff` / `requireSuperAdmin` / `requirePlayer` (gameplay);
  pages → `getPageUser({ roles })` (404 for other roles). Hidden links are not access control.
- One-time passwords are never stored in Redux, storage or logs.

## Git and operational safety
- Do not commit, push, deploy or create PRs unless explicitly asked.
- Do not reset, force-push, clean, checkout over, or overwrite user changes.
- Do not edit unrelated files or generated artifacts without a reason.
- Ask before destructive or irreversible operations.

## Definition of done
- Requested behavior is implemented without unrelated changes.
- Relevant lint/tests/build have been run where available.
- Regressions, assumptions and unverified checks are clearly reported.
