# SnapBlog Backend

A compact Node.js 22 and Express 5 backend for the SnapBlog AWS Cloud Foundations capstone project. MySQL access uses `mysql2/promise` and a reusable connection pool. Authentication uses scrypt password hashes and short-lived JWTs in HttpOnly cookies.

## Installation

```bash
cd backend
npm install
```

## Environment

Copy `.env.example` to `.env` and set `DB_PASSWORD` locally. Never commit `.env` or share its values:

```text
NODE_ENV=development
PORT=5000
HOST=127.0.0.1
FRONTEND_URL=http://localhost:5173
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=snapblog
DB_USER=snapblog_app
DB_PASSWORD=
DB_CONNECTION_LIMIT=5
DB_SSL=false
DB_SSL_CA_PATH=
JWT_SECRET=
JWT_EXPIRES_IN=1h
```

Database settings are validated when a database-backed operation is requested. Authentication requires `JWT_SECRET` to contain at least 32 bytes; there is no fallback secret. Generate a value locally with Node.js and put it only in the ignored `.env` file:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Set `JWT_EXPIRES_IN=1h` unless there is a specific reason to choose another supported duration. The application defaults to loopback host `127.0.0.1` and port `5000`. Browser requests should use `http://localhost:5000` with the frontend at `http://localhost:5173` so both use the same hostname. With `DB_SSL=true`, provide a readable CA certificate in `DB_SSL_CA_PATH`; certificate verification remains enabled.

## Initialize the database schema

The `snapblog` database is provisioned separately. An administrator must run the schema with an account allowed to create tables; the application account should not be used for schema setup. The configured application user needs `SELECT`, `INSERT`, `UPDATE` and `DELETE` privileges on `snapblog.*`.

From a MySQL command prompt, connect as the schema administrator:

```text
mysql --host=127.0.0.1 --port=3306 --user=schema_admin --password snapblog
```

At the MySQL prompt, run the Windows-compatible `SOURCE` command:

```sql
SOURCE C:/Users/Alik/Desktop/SnapBlog/backend/database/schema.sql;
```

The schema creates the `users` table before `posts`, then relates each post to its author with a restrictive foreign key. It is not run automatically by the application.

For an existing Phase 8 database, apply the one-time non-destructive status migration instead of rerunning the fresh-install schema:

```sql
SOURCE C:/Users/Alik/Desktop/SnapBlog/backend/database/migrations/001_add_post_status.sql;
```

This adds `status` with a `published` default, so existing rows remain publicly visible, and adds an index for status/date queries. Do not execute it more than once. Back up the database according to your local operating procedure before applying schema changes.

## Development

```bash
npm run dev
```

## Production

```bash
npm start
```

Set `NODE_ENV=production` and the required host, port and frontend origin before production deployment.

## Tests

```bash
npm test
```

Tests use the built-in Node.js test runner and native fetch.

## Demo post seed

If the `posts` table is empty, the repeatable seed script can insert 12 fictional published articles across the supported categories, including three featured stories:

```powershell
npm run seed:demo
```

The script skips seeding when any post already exists, uses a transaction and a MySQL advisory lock, and never overwrites existing users or posts. If needed, it creates one fictional author with a cryptographically generated, undisclosed password hash. The script requires the manually configured database environment and an already-applied post-status migration. It is never run by application startup or automated tests.

## Health endpoint

```text
GET /api/health
```

Example response:

```json
{
  "status": "ok",
  "service": "snapblog-backend",
  "timestamp": "2026-11-27T12:00:00.000Z",
  "uptime": 12
}
```

This endpoint reports application health only. It does not claim that databases or AWS services are connected.

Database connectivity is checked separately by executing `SELECT 1` through the pool:

```text
GET /api/health/db
```

It returns `200` with `{"status":"ok","database":"connected"}` when MySQL is reachable, or `503` with `{"status":"error","database":"unavailable"}` otherwise. It never includes connection details. Configure local MySQL before expecting this endpoint to report a successful connection.

The same TLS settings support future Amazon RDS MySQL connections. No AWS certificate is downloaded and no AWS service is contacted by this project phase.

## Authentication API

All authentication and profile responses use `Cache-Control: no-store`. Credentials are accepted only in JSON request bodies and are never logged or returned.

### Register

`POST /api/auth/register`

```json
{
  "username": "river_writer",
  "email": "river.writer@example.com",
  "password": "Example-Only-Password-42!",
  "displayName": "River Writer"
}
```

Returns HTTP `201` with `{ "user": { "id", "username", "displayName", "email", "bio", "createdAt" } }` and sets the session cookie. Username and email are normalized to lowercase. Duplicate username or email returns HTTP `409` without identifying which one matched.

### Login

`POST /api/auth/login` accepts `email` and `password`. Successful login returns HTTP `200` with the safe user object and sets the cookie. Invalid credentials return the same generic HTTP `401` message whether the email is missing or the password is wrong.

### Current user and profile

- `GET /api/auth/me` returns the authenticated account's safe user object, including its own email.
- `PATCH /api/users/me` updates only `username`, `displayName` and `bio`.

Both endpoints require the session cookie. Profile updates use the authenticated user ID from the verified JWT, never a client-provided ID.

### Logout

`POST /api/auth/logout` clears the cookie. JWTs are stateless: clearing the browser cookie does not invalidate a previously copied token before its expiration. Server-side revocation and refresh tokens are not implemented.

## Passwords, JWTs and cookies

Passwords are hashed asynchronously with Node.js `crypto.scrypt`, a random 16-byte salt and the OWASP profile `N=131072, r=8, p=1`. The encoded, versioned value stores its parameters, salt and derived key in `password_hash`; plaintext passwords are never stored. Login uses constant-time comparison and performs a dummy scrypt verification when the account does not exist.

JWTs are signed with HS256, explicit issuer and audience, the user ID in `sub`, and a required expiration. They contain no email or profile data. The token is only sent in an HttpOnly, SameSite=Lax cookie with path `/`; it is not returned in JSON or stored in browser localStorage. Cookies are Secure in production and non-Secure only for local HTTP development.

## CORS and CSRF policy

CORS allows only the configured `FRONTEND_URL`, with credentials enabled and only the required methods and headers. State-changing authentication/profile requests must include all of:

- `Origin: http://localhost:5173` (must exactly match `FRONTEND_URL`)
- `Content-Type: application/json`
- `X-SnapBlog-Request: 1`

Missing or untrusted origins, unsupported content types and absent custom headers are rejected. These requirements prevent ordinary cross-origin HTML forms from submitting state-changing requests. The current Axios client sends cookies with credentials enabled and adds the custom header to POST, PATCH and DELETE requests.

Production authentication requires HTTPS and a same-site frontend/backend deployment. Do not weaken Secure cookies to support cross-site S3 static website hosting; use an appropriate same-site HTTPS architecture instead.

## Posts API

Post responses use camelCase fields. Author data contains only `id`, `username` and `displayName`; email and password hashes are never included. `readingTime` is returned in the existing frontend format, for example `"3 min read"`, and is calculated by the backend at 200 words per minute. Article `content` is plain untrusted text; clients must render it as text/React elements and must not execute it as raw HTML.

| Method and route | Access | Behavior |
| --- | --- | --- |
| `GET /api/posts` | Public | Published summaries, pagination, category and search |
| `GET /api/posts/featured` | Public | Up to five published featured summaries |
| `GET /api/posts/mine` | Authenticated | The current user's posts, including drafts |
| `GET /api/posts/:id` | Public / owner for drafts | Full published article; drafts return 404 to anyone except their owner |
| `POST /api/posts` | Authenticated + CSRF | Create a draft or published post |
| `PATCH /api/posts/:id` | Owner + CSRF | Partially update a post or change its status |
| `DELETE /api/posts/:id` | Owner + CSRF | Delete an owned post; returns 204 |

`GET /api/posts` and `/api/posts/mine` accept `page` (default `1`) and `limit` (default `12`, maximum `50`). The public route also accepts an exact supported `category` and a `search` string matched against title and excerpt. The mine route accepts `status=draft` or `status=published`. Invalid values return HTTP 400. Lists return `{ "posts": [...], "pagination": { "page", "limit", "total", "totalPages" } }` and never include full content.

Example public response:

```json
{
  "posts": [
    {
      "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "title": "A thoughtful story",
      "excerpt": "A short introduction to the article.",
      "category": "Design",
      "imageKey": null,
      "readingTime": "3 min read",
      "featured": false,
      "status": "published",
      "createdAt": "2026-11-27T12:00:00.000Z",
      "updatedAt": "2026-11-27T12:00:00.000Z",
      "author": {
        "id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        "username": "river_writer",
        "displayName": "River Writer"
      }
    }
  ],
  "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

Create JSON fields are `title`, `excerpt`, `content`, `category`, optional `imageKey` and optional `status`. Status defaults to `draft`. A draft may have incomplete title, excerpt and content, but it still needs a supported category because of the database constraint. Publishing requires a title of at least 5 characters, excerpt of at least 10 characters and content of at least 50 characters. Maximums are 120 characters, 250 characters and 90,000 UTF-8 bytes for content (within the 100 KB JSON request limit). Supported categories are Technology, Design, Lifestyle, Culture and Productivity. Ownership is derived from the verified session; `userId`, `authorId` and `featured` are rejected.

```json
{
  "title": "A thoughtful story",
  "excerpt": "A short introduction to the article.",
  "content": "At least fifty characters of plain article text are required to publish.",
  "category": "Design",
  "imageKey": null,
  "status": "published"
}
```

Successful creation returns HTTP 201 with `{ "post": { ... } }`. Update accepts any non-empty subset of the editable fields. Setting `status` to `published` validates the merged post; setting it to `draft` unpublishes it. Attempts to change owner or featured state are rejected. Unauthorized ownership operations and inaccessible drafts return 404 to avoid disclosing another user's post. `/mine` and article-detail responses use `Cache-Control: no-store`.

All POST, PATCH and DELETE requests require the existing auth cookie and CSRF policy headers: trusted `Origin`, `Content-Type: application/json` and `X-SnapBlog-Request: 1`.

## Manual PowerShell API test

Use only this fictional `example.com` account for local testing. Change the username/email if the same test account already exists; do not reuse a real password. The commands keep the HttpOnly cookie in a PowerShell web session.

```powershell
$baseUrl = 'http://localhost:5000'
$headers = @{
  Origin = 'http://localhost:5173'
  'X-SnapBlog-Request' = '1'
}
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

$registration = @{
  username = 'river_writer_09'
  email = 'river.writer.09@example.com'
  password = 'Example-Only-Password-42!'
  displayName = 'River Writer'
} | ConvertTo-Json

Invoke-RestMethod -Uri "$baseUrl/api/auth/register" -Method Post `
  -Headers $headers -ContentType 'application/json' -Body $registration -WebSession $session

Invoke-RestMethod -Uri "$baseUrl/api/auth/me" -Method Get -WebSession $session

$profileUpdate = @{
  displayName = 'River Writer Updated'
  bio = 'A fictional local test profile.'
} | ConvertTo-Json

Invoke-RestMethod -Uri "$baseUrl/api/users/me" -Method Patch `
  -Headers $headers -ContentType 'application/json' -Body $profileUpdate -WebSession $session

Invoke-RestMethod -Uri "$baseUrl/api/auth/logout" -Method Post `
  -Headers $headers -ContentType 'application/json' -Body '{}' -WebSession $session

$login = @{
  email = 'river.writer.09@example.com'
  password = 'Example-Only-Password-42!'
} | ConvertTo-Json

Invoke-RestMethod -Uri "$baseUrl/api/auth/login" -Method Post `
  -Headers $headers -ContentType 'application/json' -Body $login -WebSession $session
```

Start the backend with `npm run dev` first. The examples create/update a local test account in MySQL; they are manual tests and are not run by `npm test`.

## Manual PowerShell post API test

First create this fictional local account with the authentication example above (or use another local test account). Do not use a real password. The `WebRequestSession` preserves the HttpOnly cookie between requests.

```powershell
$baseUrl = 'http://localhost:5000'
$headers = @{
  Origin = 'http://localhost:5173'
  'X-SnapBlog-Request' = '1'
}
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

$login = @{
  email = 'river.writer.09@example.com'
  password = 'Example-Only-Password-42!'
} | ConvertTo-Json

Invoke-RestMethod -Uri "$baseUrl/api/auth/login" -Method Post `
  -Headers $headers -ContentType 'application/json' -Body $login -WebSession $session

Invoke-RestMethod -Uri "$baseUrl/api/posts?page=1&limit=12&category=Design" -Method Get
Invoke-RestMethod -Uri "$baseUrl/api/posts?search=reading" -Method Get
Invoke-RestMethod -Uri "$baseUrl/api/posts/featured" -Method Get
Invoke-RestMethod -Uri "$baseUrl/api/posts/mine?status=draft" -Method Get -WebSession $session

$draftBody = @{ category = 'Technology' } | ConvertTo-Json
$draft = Invoke-RestMethod -Uri "$baseUrl/api/posts" -Method Post `
  -Headers $headers -ContentType 'application/json' -Body $draftBody -WebSession $session
$postId = $draft.post.id

$publishBody = @{
  title = 'A local API test story'
  excerpt = 'A fictional article for verifying the local posts API.'
  content = 'This fictional article contains more than fifty characters so it can be published by the local API. It is only test content.'
  category = 'Technology'
  status = 'published'
} | ConvertTo-Json

Invoke-RestMethod -Uri "$baseUrl/api/posts/$postId" -Method Patch `
  -Headers $headers -ContentType 'application/json' -Body $publishBody -WebSession $session
Invoke-RestMethod -Uri "$baseUrl/api/posts/$postId" -Method Get

$unpublishBody = @{ status = 'draft' } | ConvertTo-Json
Invoke-RestMethod -Uri "$baseUrl/api/posts/$postId" -Method Patch `
  -Headers $headers -ContentType 'application/json' -Body $unpublishBody -WebSession $session

Invoke-RestMethod -Uri "$baseUrl/api/posts/$postId" -Method Delete `
  -Headers $headers -WebSession $session
```

These commands create and delete only the post whose ID is returned in `$draft`. They write to the configured local database and are not run by automated tests.

## Structure

- `src/config/env.js` loads and validates HTTP environment configuration.
- `src/config/database.js` lazily creates the MySQL connection pool and checks connectivity.
- `src/config/auth.js` validates JWT configuration and defines cookie attributes.
- `database/schema.sql` defines the initial MySQL tables.
- `src/services/app.js` creates the Express application.
- `src/server.js` starts the HTTP server.
- `src/services` contains database, password, token and account logic.
- `src/controllers` contains HTTP request handlers, including post validation.
- `src/routes` defines health, authentication, profile and post API routes.
- `src/middleware` contains authentication, CSRF, rate-limit, 404 and error handling.
- `tests` contains native Node.js tests.

## Limitations

The frontend now uses the backend authentication and posts API for sign-in, profile, drafts and published posts. Story image uploads and S3 delivery are not implemented; posts use local bundled cover placeholders when `imageKey` is null. There is no password reset, email verification, password change, refresh-token flow or immediate JWT revocation. Rate limits are in-memory per backend process. Automated tests use in-memory repositories and do not modify real MySQL data; the seed command is a separate manual operation.
