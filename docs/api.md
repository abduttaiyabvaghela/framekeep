# Framekeep API v1

The website and future mobile apps use `/api/v1`. Use HTTPS in hosted environments and send `Accept: application/json`. The browser uses an HTTP-only session cookie and a CSRF token. Mobile clients use `Authorization: Bearer <token>` and store the token in the OS keychain. Tokens expire after 30 days.

| Method and path | Request and result |
| --- | --- |
| `GET /catalog` | Annual plan price in cents, configured media providers, and available test gateways in `test_gateways` |
| `POST /public/instagram/lookup` | `{source}` browses public Instagram profile/post/reel/story data without sign-in or password (rate-limited, cached 5m) |
| `POST /public/instagram/download` | `{url}` streams a verified public Instagram CDN image/video without sign-in (rate-limited) |
| `POST /tokens/register` or `POST /tokens` | `{email,password,device}` returns `token`, `token_type`, `expires_at`, and `user` |
| `POST /password/forgot` | `{email}` sends a password reset link if the account exists and returns a generic `200` message |
| `POST /password/reset` | `{email,token,password,password_confirmation}` updates the password, revokes existing tokens/sessions, and invalidates the token |
| `DELETE /tokens/current` | Revokes the bearer token used for the request |
| `GET /me` | Account data and the `admin`, `pro` and `full_access` flags |
| `GET /instagram/connection` | Connected professional username and expiration, if active |
| `POST /imports` | `{platform,source}` queues an import and returns 202 and an import ID |
| `GET /imports` | Paginated imports owned by the account. Optional `platform`; `instagram` includes public and connected Instagram sources. |
| `GET /imports/{id}` | Import `status`, `pages` processed and any provider message |
| `GET /imports/{id}/items` | Paginated media and downloadable qualities. Optional `type=photo|video|reel|story` |
| `POST /media/{id}/download` | `{quality:0}` streams the chosen variant as an attachment |
| `POST /exports` | `{import_id}` or `{items:[{id,quality}]}` queues a ZIP and returns 202 and an export ID |
| `GET /exports/{id}` | ZIP status, expiration and any skipped-file message |
| `GET /exports/{id}/download` | Streams the completed ZIP or redirects to a short-lived S3 link |
| `POST /checkout` | Accepts `{plan:"pro-annual",gateway:"stripe"}` or gateway `razorpay`. A configured test gateway returns a hosted checkout URL and `mode:"test"`. Disabled checkout returns 503. |

Send `cursor=<next_cursor>` to advance lists. A null cursor indicates the final page. Imports and exports report `queued`, `running`, `completed`, or `failed`. Poll while an operation is active and back off on 429. A YouTube item has a permalink and an empty `qualities` list. Use the variant IDs from the most recent item response. HTTP errors include `message`, with `errors` keyed by field for validation responses.

The browser authorizes Instagram through `POST /session/instagram/connect` and Meta's HTTPS callback. After the owner connects, web and mobile clients can create imports with `platform=instagram_pro` and `source=media` or `source=stories`. Disconnecting removes the stored provider token and preserves prior library entries.
