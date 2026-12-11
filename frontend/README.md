# SnapBlog Frontend

SnapBlog is a React, Vite and SCSS editorial blogging application. It uses the Express API for authentication and post data.

## Run locally

```powershell
npm install
npm run dev
```

The development server runs on port `5173`. Copy `.env.example` to `.env.local` only if you need to change the API URL. Development defaults to `http://localhost:5000/api`; production defaults to a same-origin `/api` path and rejects a localhost API URL.

## Backend connection

The browser sends cookies with requests to the backend and includes `X-SnapBlog-Request: 1` on state-changing requests. Keep the frontend and backend on `localhost` during development so the configured CORS origin and cookie behavior remain consistent. Production must route `/api` through a same-site HTTPS proxy or equivalent; a static S3 website endpoint alone does not provide that API route.

The frontend does not store JWTs. Its session is restored by calling `GET /auth/me`.

## Validation

```powershell
npm run lint
npm run build
```

Story cover uploads are not connected to the backend yet; articles without an image use bundled local editorial covers.
