# Collection Downloader

A web application for browsing RO-Crate collections hierarchically, selecting files, and downloading them as a zip.

## Features

- **Hierarchical Browser:** Navigate Collections → Sub-collections → Items → Files with expand/collapse
- **Open to Everyone:** Browse and download open files without an account, or require a login for everything
- **Blocked Media Types:** Stop chosen formats, such as WAV or MXF, from being downloaded
- **File Size Tracking:** View sizes at file, item, and collection levels with running totals
- **Background Export:** Selected files are zipped and uploaded to S3, with the download link emailed to people who are signed in

## Tech Stack

- **Frontend:** React 19, TanStack Router, TanStack Query, Tailwind CSS, shadcn/ui
- **Backend:** TanStack Start (SSR React framework with server functions)
- **State Management:** Jotai (atomic state management)
- **Infrastructure:** AWS S3 or an S3-compatible store (zip storage), AWS SES or SMTP (email)

## Prerequisites

- Node.js 26+
- pnpm
- S3 bucket (AWS or S3-compatible, such as Versity Gateway)
- AWS SES or an SMTP server for sending email
- OIDC provider for authentication

## Setup

1. **Install dependencies:**

   ```bash
   pnpm install
   ```

2. **Configure environment:**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` with your configuration:

   ```bash
   # RO-Crate API
   ROCRATE_API_BASE_URL=https://your-api.example.com

   # OIDC Authentication
   OIDC_ISSUER=https://your-idp.example.com
   OIDC_CLIENT_ID=your-client-id
   OIDC_CLIENT_SECRET=your-client-secret
   OIDC_REDIRECT_URI=http://localhost:3000/auth/callback

   # Session
   SESSION_SECRET=your-secret-at-least-32-characters

   # AWS
   AWS_REGION=ap-southeast-2
   S3_BUCKET=your-bucket
   EMAIL_FROM=noreply@example.com
   ```

3. **Run development servers:**

   ```bash
   pnpm dev
   ```

## Scripts

| Command      | Description                         |
| ------------ | ----------------------------------- |
| `pnpm dev`   | Run frontend + backend concurrently |
| `pnpm build` | Build for production                |
| `pnpm start` | Start production server             |

## Architecture

```
┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│   Browser   │────▶│ TanStack Start  │────▶│ RO-Crate API│
└─────────────┘     │  (Server Funcs) │     └─────────────┘
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
       ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
       │   AWS SES   │ │   Export    │ │   AWS S3    │
       │   (email)   │ │  Processor  │ │   (zips)    │
       └─────────────┘ └─────────────┘ └─────────────┘
```

1. User browses collections and selects files in the React frontend
2. Server functions fetch data from RO-Crate API with the user's access token, or without one when they are signed out
3. Export request triggers in-process background job
4. Processor downloads files, creates zip, uploads to S3
5. The progress page shows a presigned download link. People who are signed in also get it by email, via SES, or SMTP when `SMTP_URL` is set

## Project Structure

```
src/
├── routes/           # TanStack Start file-based routes
├── components/       # React components (ui/, browser/, layout/, common/)
├── hooks/            # TanStack Query hooks
├── lib/              # Utilities
├── store/            # Jotai state management
├── server/           # Server-only code (functions/, services/)
├── shared/           # Shared types/schemas
└── worker/           # Export job processor (runs in-process)
```

## AWS Setup

### S3 Bucket

Create a bucket for storing zip files. Configure lifecycle rules to auto-delete files after 24-48 hours.

To use an S3-compatible store such as Versity Gateway instead of AWS S3, set `AWS_ENDPOINT_URL_S3` to its endpoint (read by the AWS SDK).
Bucket URLs are virtual-hosted (`bucket.endpoint`) unless the endpoint is an IP address, so the store must serve buckets at that hostname.

### SES

Verify your sender email address or domain. Ensure you're out of the SES sandbox for production use.
The Downloader sends raw messages through the SES v2 `SendEmail` API, so grant `ses:SendEmail` and `ses:SendRawEmail` on the sender identity.
Not needed when sending through SMTP.

### SMTP

Set `SMTP_URL` to send email through an SMTP server instead of SES:

- `smtp://user:pass@relay.example.org:587` requires STARTTLS before logging in (without credentials, it upgrades when the server offers it)
- `smtps://user:pass@relay.example.org:465` uses TLS from the start
- Leave out `user:pass@` for relays that authenticate by IP address
- Percent-encode special characters in the username and password, e.g. `@` as `%40`

**Gmail:** `smtps://you%40gmail.com:APP_PASSWORD@smtp.gmail.com:465`, using an
[app password](https://support.google.com/accounts/answer/185833) (requires 2-Step Verification).
`EMAIL_FROM` must be the Gmail address or a verified "Send mail as" alias, otherwise Gmail rewrites the sender.
Gmail limits sending to about 500 messages a day (about 2,000 for Google Workspace).

**Google Workspace SMTP relay:** `smtp://smtp-relay.gmail.com:587`, with the server's IP address allowed by a
Workspace admin.

## Deployment

1. Build the application:

   ```bash
   pnpm build
   ```

2. Start the server:

   ```bash
   pnpm start
   ```

Export jobs run in-process within the server, so no separate worker is needed.

For production, consider:

- Using a process manager (PM2, systemd)
- Setting up health checks

## Docker

The application is published as a Docker image to GitHub Container Registry.

### Image Details

- **Registry:** `ghcr.io/crate-works/downloader`
- **Tags:** Exact version (e.g. `1.15.2`), minor (`1.15`), major (`1`) and `latest`. Pin the major tag to get fixes and features without breaking changes.
- **Platforms:** `linux/amd64`, `linux/arm64`
- **Port:** `7000`

### Environment Variables

#### Required

| Variable               | Description              | Format                |
| ---------------------- | ------------------------ | --------------------- |
| `ROCRATE_API_BASE_URL` | RO-Crate API endpoint    | URL                   |
| `OIDC_ISSUER`          | OIDC provider issuer URL | URL                   |
| `OIDC_CLIENT_ID`       | OIDC client identifier   | String                |
| `OIDC_CLIENT_SECRET`   | OIDC client secret       | String                |
| `OIDC_REDIRECT_URI`    | OIDC callback URL        | URL                   |
| `SESSION_SECRET`       | Key that signs sessions  | String (min 32 chars) |
| `S3_BUCKET`            | S3 bucket for zip files  | String                |
| `EMAIL_FROM`           | Sender email address     | Email                 |

#### Optional

| Variable                    | Default                       | Description                                                                                         |
| --------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                  | `development`                 | Environment mode (`development`, `production`, `test`)                                              |
| `PORT`                      | `7000`                        | Server port                                                                                         |
| `BASE_PATH`                 | _(root)_                      | Subpath to serve the app under, e.g. `/downloader`                                                  |
| `OIDC_SCOPES`               | `public openid profile email` | OIDC scopes to request                                                                              |
| `AWS_REGION`                | `ap-southeast-2`              | AWS region                                                                                          |
| `AWS_ENDPOINT_URL_S3`       | _(AWS S3)_                    | Endpoint of an S3-compatible store, e.g. Versity Gateway                                            |
| `SMTP_URL`                  | _(none)_                      | `smtp://` or `smtps://` URL to send email via SMTP instead of SES; see [SMTP](#smtp)                |
| `LOGIN_REQUIRED`            | `false`                       | `true` sends signed-out visitors straight to the login; see [Requiring a login](#requiring-a-login) |
| `BLOCKED_MEDIA_TYPES`       | _(none)_                      | Media types that can't be downloaded; see [Blocked media types](#blocked-media-types)               |
| `SENTRY_DSN`                | _(none)_                      | Sentry DSN for server and browser errors; off unless set                                            |
| `SENTRY_ENVIRONMENT`        | value of `NODE_ENV`           | Environment name reported to Sentry                                                                 |
| `SENTRY_TRACES_SAMPLE_RATE` | `0`                           | Fraction of requests to send as performance traces (`0` to `1`)                                     |

#### Requiring a Login

By default, people can browse the archive and download its open files without an account. Restricted files say "Login required", which
links to the login. The RO-Crate API decides who can download a file.

An export by someone signed out sends no email: its download link appears only on the export's progress page, which lasts an hour after the
zip is ready. People who sign in get the link by email as well.

Set `LOGIN_REQUIRED=true` if nothing in your archive can be downloaded without an account. Visitors then go straight to your OIDC provider's
login, and the server refuses searches, listings and exports from anyone signed out. Any value other than `true` or `false` stops the app
at start-up.

If your RO-Crate API answers signed-out requests with a 401, visitors are sent to the login whatever this is set to.

#### Blocked Media Types

Files whose media type is in `BLOCKED_MEDIA_TYPES` are marked "archival" and can't be selected. Use it for formats that are expensive to
retrieve, such as those kept in cold storage. It isn't access control: the RO-Crate API decides who can fetch a file.

Nothing is blocked by default. Set a comma-separated list, naming every media type your API uses for a format. To block WAV, MKV, AVI, MXF
and TIFF, as versions before this setting did:

```bash
BLOCKED_MEDIA_TYPES=audio/wav,audio/x-wav,video/x-matroska,video/matroska,video/mxf,application/mxf,video/x-msvideo,image/tiff
```

#### AWS Credentials

AWS credentials can be provided via environment variables or IAM role:

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`

When running on AWS infrastructure (EC2, ECS, Lambda), prefer using IAM roles instead of explicit credentials.

### Usage Examples

**Using an environment file:**

```bash
docker run -d \
  --name arocapi-downloader \
  -p 7000:7000 \
  --env-file .env \
  ghcr.io/crate-works/downloader:latest
```

**With inline environment variables:**

```bash
docker run -d \
  --name arocapi-downloader \
  -p 7000:7000 \
  -e ROCRATE_API_BASE_URL=https://api.example.com \
  -e OIDC_ISSUER=https://idp.example.com \
  -e OIDC_CLIENT_ID=your-client-id \
  -e OIDC_CLIENT_SECRET=your-client-secret \
  -e OIDC_REDIRECT_URI=https://app.example.com/api/auth/callback \
  -e SESSION_SECRET=your-secret-at-least-32-characters \
  -e S3_BUCKET=your-bucket \
  -e EMAIL_FROM=noreply@example.com \
  -e AWS_REGION=ap-southeast-2 \
  -e AWS_ACCESS_KEY_ID=your-access-key \
  -e AWS_SECRET_ACCESS_KEY=your-secret-key \
  ghcr.io/crate-works/downloader:latest
```

**Docker Compose:**

```yaml
services:
  arocapi-downloader:
    image: ghcr.io/crate-works/downloader:latest
    ports:
      - "7000:7000"
    environment:
      - NODE_ENV=production
      - ROCRATE_API_BASE_URL=https://api.example.com
      - OIDC_ISSUER=https://idp.example.com
      - OIDC_CLIENT_ID=${OIDC_CLIENT_ID}
      - OIDC_CLIENT_SECRET=${OIDC_CLIENT_SECRET}
      - OIDC_REDIRECT_URI=https://app.example.com/api/auth/callback
      - SESSION_SECRET=${SESSION_SECRET}
      - S3_BUCKET=${S3_BUCKET}
      - EMAIL_FROM=noreply@example.com
      - AWS_REGION=ap-southeast-2
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}
    restart: unless-stopped
```

### Serving Under a Subpath

Set `BASE_PATH` to mount the application somewhere other than the domain root:

```yaml
environment:
  - BASE_PATH=/downloader
  - OIDC_REDIRECT_URI=https://app.example.com/downloader/api/auth/callback
```

Notes:

- The reverse proxy must pass the prefix through unchanged (no path rewriting), e.g. nginx `proxy_pass http://arocapi-downloader:7000;` with no trailing path.
- `OIDC_REDIRECT_URI` must include the subpath, and the updated URI must be registered with your OIDC provider.
- Nested subpaths such as `/apps/downloader` are supported. Changing `BASE_PATH` requires recreating the container (`docker compose up -d` does this automatically).

### Health Check

The container includes a built-in health check. The application responds on port `7000` at `BASE_PATH` (the root path `/` by default). It answers `200` there without calling the RO-Crate API or the OIDC provider, unless the request accepts `text/html`, as a browser's does: those are redirected. You can verify the container is running with:

```bash
curl http://localhost:7000/
```

## Licence

ISC
