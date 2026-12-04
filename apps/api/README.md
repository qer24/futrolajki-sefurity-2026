# API configuration

The API reads `apps/api/.env` when started with the package scripts.

## Authentication

The development script sets `NODE_ENV=development` and seeds a local `admin`
account. If an existing local admin has a password, startup clears it and
revokes its sessions. Sign in at `/login` with nickname `admin` and an empty
password; this passwordless login is limited to loopback requests and is never
accepted in production. Production must run with `NODE_ENV=production` and set
`ADMIN_PASSWORD` in `apps/api/.env` to an 8–128 character password. Startup
creates or updates the `admin` account using a password hash and revokes its
sessions if the configured password changes.

Public registration is available at `POST /api/auth/register` with a nickname
and a password of 8–128 characters. Registration assigns the `user` role and
starts a session. `POST /api/auth/login` accepts nickname and password.
Sessions are stored server-side and sent as HttpOnly, SameSite=Lax cookies;
`POST /api/auth/logout` revokes the current session. All other API endpoints,
including health and module discovery, require an authenticated session.

Roles are `user`, `info`, `porządkowa`, `dowódca`, `admin`, and `kiosk`. The web routes
`/dashboard`, `/logs`, and `/admin` and their supporting duty-history and
administration API operations require `dowódca` or `admin`. The existing NFC
roster records are migrated without passwords and remain non-login records;
public registration cannot claim an existing nickname.

Set `WEB_ORIGIN` to the exact web origin when deploying, and set
`VITE_API_BASE_URL` when building the web app if the API is not at
`http://localhost:3001/api`. If web and API use different subdomains, set
`COOKIE_DOMAIN` to their shared parent domain so server-side page guards can
read the session cookie. A `user_identities` table provides a provider and
provider-subject mapping point for future OAuth integration; no OAuth flow is
enabled yet.

Set `DISABLED_MODULES=counters,interventions` to disable optional modules. The
value is a comma-separated list; when unset or empty, all optional modules
remain enabled.
Use `DISABLED_MODULES=interventions` to disable only the intervention notes
module.
This replaces the former `COUNTERS_ENABLED` setting.
The API rejects unknown module IDs and core modules (`people` and `duty`) with a
clear startup error. Disabling a module skips its database schema initialization and leaves its API
routes unmounted. `/api/modules` returns the disabled module IDs, which the web
UI uses to hide matching navigation entries and redirect direct visits to
disabled module pages.

NFC tags are scanned in the web app with Android Chrome's Web NFC API. Scanning
must be started from the page over a secure connection. The authenticated
`POST /api/nfc/scan` endpoint lets a user toggle only their own duty; `dowódca`,
`admin`, and `kiosk` accounts may toggle any scanned user's duty. To set up the
stationary reader, register a dedicated account and assign it the `kiosk` role
from Admin; do not use a personal account for the shared device. Tags must be
readable as NDEF by Web NFC.
