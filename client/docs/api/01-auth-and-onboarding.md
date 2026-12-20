# Authentication and onboarding

Sign-in with Google, phone verification, sessions, profile setup and guardian consent. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`GET /`](#get--service-greeting) | Service greeting | Public: no token |
| [`GET /health`](#get-health-health-check) | Health check | Public: no token |
| [`POST /auth/google`](#post-authgoogle-sign-in-with-google) | Sign in or register with Google | Public: no token |
| [`POST /auth/phone/otp/request`](#post-authphoneotprequest-send-a-phone-verification-code) | Send a phone verification code | Any signed-in user who has no verified phone yet |
| [`POST /auth/phone/verify`](#post-authphoneverify-verify-the-phone-number) | Verify the phone number | Any signed-in user who has no verified phone yet |
| [`GET /auth/me`](#get-authme-the-signed-in-user) | The signed-in user | Any signed-in user |
| [`POST /auth/refresh`](#post-authrefresh-get-new-tokens) | Get new tokens | Public: no token. The refresh token in the body is the credential |
| [`POST /auth/logout`](#post-authlogout-sign-out-of-this-device) | Sign out of this device | Public: no token. The refresh token in the body is the credential |
| [`POST /auth/logout-all`](#post-authlogout-all-sign-out-of-every-device) | Sign out of every device | Any signed-in user |
| [`GET /users/username-available`](#get-usersusername-available-check-a-username) | Check a username | Any signed-in user |
| [`PUT /users/me/profile`](#put-usersmeprofile-set-up-the-profile) | Set up the profile | Any signed-in user |
| [`PATCH /users/me/profile`](#patch-usersmeprofile-edit-the-profile) | Edit the profile | Any signed-in user with a completed profile |
| [`POST /users/me/guardian`](#post-usersmeguardian-ask-for-guardian-consent) | Ask for guardian consent | Any signed-in user aged 10 to 17 whose profile details are saved |
| [`POST /users/me/guardian/verify`](#post-usersmeguardianverify-confirm-the-guardian-code) | Confirm the guardian code | Any signed-in user who asked for guardian consent |

## GET /: Service greeting

- **Method and path:** `GET /api/v1`
- **Access:** Public: no token.
- **What it does:** Answers a fixed text. Use `GET /health` for monitoring instead.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1 HTTP/1.1
Host: localhost:3000
```

**Success response:** `200 OK`

`Content-Type: text/html; charset=utf-8`

```text
Hello World!
```

**Error responses:** only the general errors listed in [README.md](README.md#general-errors).

## GET /health: Health check

- **Method and path:** `GET /api/v1/health`
- **Access:** Public: no token.
- **What it does:** Runs `SELECT 1` on the database. Not written to the request log.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/health HTTP/1.1
Host: localhost:3000
```

**Success response:** `200 OK`

```json
{
  "status": "ok",
  "database": "up",
  "latencyMs": 1,
  "time": "2026-12-13T16:17:31.402Z"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `status` | string: ok | Always `ok` with a 200 |
| `database` | string: up | Always `up` with a 200 |
| `latencyMs` | integer | Time of the database check in milliseconds |
| `time` | string, ISO 8601 date-time in UTC | Server time |

**Error responses**

| Status | Code | When |
|---|---|---|
| 503 Service Unavailable | `SERVICE_UNAVAILABLE` | The database cannot be reached |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 503, "error": "Service Unavailable", "code": "SERVICE_UNAVAILABLE", "message": "Database is unreachable", "path": "/api/v1/health", "timestamp": "2026-12-13T16:23:26.161Z", "requestId": "c19bfa7d-b5b2-4f1f-a563-6784143f3de3"}
```

## The sign-in flow

1. **Google.** The app runs Google Sign-In and sends the ID token to `POST /auth/google`. This is the only way to register or log in; there is no phone login. The response has the access and refresh tokens.
2. **Profile.** `profileNextStep` from `GET /auth/me` leads through profile setup.
3. **Phone (optional, any time).** A phone number is not needed to use the app. The person can add one later with `POST /auth/phone/otp/request`, then `POST /auth/phone/verify` with the code. It is set once and belongs to one account. Until it is added (`phoneVerified: false`):
   - memberships an owner prepared for that number (member import, trainer invitation) do not reach the account; they are linked the moment the number is verified;
   - the person gets no WhatsApp or SMS fee reminders (they are skipped with `PHONE_NOT_VERIFIED`);
   - an owner sees no number for them in a join request.

**Without text messages.** With `OTP_PROVIDER=disabled` (no SMS provider yet) nothing is ever sent: `GET /auth/me` reports `smsAvailable: false`, the phone and guardian code routes answer `503 SMS_UNAVAILABLE`, and profile setup refuses a date of birth under 18 with `403 MINORS_NOT_SUPPORTED`, saving nothing. Switching a provider on enables all of it at once.

**Server configuration.** `GOOGLE_CLIENT_IDS` lists the OAuth client IDs (Android, iOS, web) whose ID tokens are accepted, comma-separated. In development and tests `GOOGLE_TOKEN_VERIFIER=fake` accepts `fake-google:<sub>` or `fake-google:<sub>:<email>` as the `idToken`, so the API can be used without Google; the server refuses to start with it in production.

## POST /auth/google: Sign in with Google

- **Method and path:** `POST /api/v1/auth/google`
- **Access:** Public: no token.
- **What it does:** Sign-up and sign-in are this one call. The server checks the Google ID token: Google's signature, the expiry, the issuer, and that it was issued to one of the app's own OAuth clients. A Google account seen for the first time gets a new CALFIT account, without a phone number. The account is found by the Google account id (`sub`) only, never by email. For an account with a verified phone, memberships the owner prepared for that number since the last sign-in are connected.
- **Database:** Creates the user if new (Google account id and, when Google marks it verified, the email). Keeps the email current. Records acceptance of the Terms and Privacy Policy once per policy version, with time and IP address. Creates a session.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `idToken` | string | Yes | none | The ID token from Google Sign-In. 1 to 4096 characters. Trimmed |
| `acceptedTerms` | boolean | Yes | none | Must be `true`, on every sign-in |
| `device` | object | No | none | Shown in the session record |
| `device.name` | string | No | the User-Agent header | 1 to 100 characters |
| `device.platform` | string | No | none | `ios`, `android` or `web` |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/auth/google HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "idToken": "<Google ID token>",
  "acceptedTerms": true,
  "device": {
    "name": "Pixel 8",
    "platform": "android"
  }
}
```

**Success response (New Google account):** `200 OK`

```json
{
  "accessToken": "<accessToken>",
  "refreshToken": "<refreshToken>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "refreshExpiresAt": "2027-01-14T16:17:31.450Z",
  "isNewUser": true,
  "user": {
    "id": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
    "username": null,
    "name": null,
    "avatarUrl": null,
    "phoneVerified": false,
    "profileCompleted": false
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `accessToken` | string | Send as `Authorization: Bearer <accessToken>`. Valid for `expiresIn` seconds |
| `refreshToken` | string | For `POST /auth/refresh` and `POST /auth/logout`. Store it securely |
| `tokenType` | string | Always `Bearer` |
| `expiresIn` | number | Access token lifetime in seconds (900) |
| `refreshExpiresAt` | string, ISO 8601 date-time in UTC | When the refresh token stops working (30 days) |
| `isNewUser` | boolean | true when this call created the account |
| `user.id` | string, UUID | User id |
| `user.username`, `user.name`, `user.avatarUrl` | string, or null | Profile fields; null until profile setup |
| `user.phoneVerified` | boolean | false: no phone yet. Optional; the app can offer to add one |
| `user.profileCompleted` | boolean | false: show profile setup (after the phone) |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | `idToken` missing or too long, or `acceptedTerms` not `true` |
| 401 Unauthorized | `GOOGLE_TOKEN_INVALID` | The token is not a valid Google ID token for this app: bad signature, expired, wrong client |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 503 Service Unavailable | `GOOGLE_UNAVAILABLE` | Google's signing keys could not be fetched; try again |

## POST /auth/phone/otp/request: Send a phone verification code

- **Method and path:** `POST /api/v1/auth/phone/otp/request`
- **Access:** Any signed-in user who has no verified phone yet.
- **What it does:** Sends a 6-digit code by SMS to the number. In development the code is written to the server log (and is `OTP_DEV_FIXED_CODE` when that is set). The code is valid for 5 minutes. Limits: 30 seconds between codes to one number, 5 codes per number and 20 per IP address per hour; guardian codes count against the same limits.
- **Database:** Creates an `otp_requests` row holding a keyed hash of the code, never the code. The row is deleted again if the SMS cannot be sent.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `phone` | string, E.164 | Yes | none | `+`, then 8 to 15 digits, first digit not 0. Indian numbers: `+91` and 10 digits starting with 6 to 9. Trimmed |

**Example request**

```http
POST /api/v1/auth/phone/otp/request HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "phone": "+919876543210"
}
```

**Success response:** `200 OK`

```json
{
  "expiresInSeconds": 300,
  "resendAfterSeconds": 30
}
```

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | The phone number is not valid |
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every protected route |
| 409 Conflict | `PHONE_ALREADY_VERIFIED` | This account already has a verified phone; it cannot be changed |
| 409 Conflict | `PHONE_ALREADY_IN_USE` | The number belongs to another account. No code is sent |
| 429 Too Many Requests | `OTP_RESEND_TOO_SOON` | Less than 30 seconds since the last code to this number |
| 429 Too Many Requests | `OTP_PHONE_LIMIT_REACHED` | 5 codes were sent to this number in the last hour |
| 429 Too Many Requests | `OTP_IP_LIMIT_REACHED` | 20 codes were requested from this IP address in the last hour |
| 503 Service Unavailable | `OTP_SEND_FAILED` | The SMS provider failed; the request does not count against the limits |
| 503 Service Unavailable | `SMS_UNAVAILABLE` | The server sends no text messages yet (`OTP_PROVIDER=disabled`) |

## POST /auth/phone/verify: Verify the phone number

- **Method and path:** `POST /api/v1/auth/phone/verify`
- **Access:** Any signed-in user who has no verified phone yet.
- **What it does:** Checks the code and saves the number on the account. A code allows 5 attempts and works once. Memberships the owner prepared for this number are connected: an invited or imported member becomes ACTIVE, and an invited trainer still has to accept.
- **Database:** Uses up the code. Sets the user's `phone` and `phoneVerifiedAt`. Links prepared memberships and writes `gym_member.linked_by_phone` to the audit log.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `phone` | string, E.164 | Yes | none | The number the code was sent to. Same rules as above |
| `code` | string, 6 digits | Yes | none | Exactly 6 digits |

**Example request**

```http
POST /api/v1/auth/phone/verify HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "phone": "+919876543210",
  "code": "123456"
}
```

**Success response:** `200 OK`

```json
{
  "phoneVerified": true,
  "phoneMasked": "+91******3210",
  "linkedGyms": 1
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `phoneVerified` | boolean | Always true |
| `phoneMasked` | string | First 3 and last 4 characters of the number |
| `linkedGyms` | number | Prepared memberships connected by this call |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | The phone or code is not valid |
| 400 Bad Request | `OTP_EXPIRED` | No code was requested, the code is older than 5 minutes, or it was already used |
| 400 Bad Request | `OTP_INVALID` | Wrong code; attempts are counted |
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every protected route |
| 409 Conflict | `PHONE_ALREADY_VERIFIED` | This account already has a verified phone |
| 409 Conflict | `PHONE_ALREADY_IN_USE` | The number belongs to another account. The code is not used up |
| 429 Too Many Requests | `OTP_ATTEMPTS_EXCEEDED` | 5 attempts were already made on this code; even the right code is refused |

## GET /auth/me: The signed-in user

- **Method and path:** `GET /api/v1/auth/me`
- **Access:** Any signed-in user.
- **What it does:** The user, the phone and profile status, and all INVITED, PENDING and ACTIVE memberships. Call it when the app starts to choose the first screen.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**: none

**Example request (Phone verified, no profile yet)**

```http
GET /api/v1/auth/me HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Phone verified, no profile yet):** `200 OK`

```json
{
  "id": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
  "phone": "+919876543210",
  "phoneVerified": true,
  "email": "asha@example.com",
  "smsAvailable": true,
  "username": null,
  "name": null,
  "avatarUrl": null,
  "bio": null,
  "privacy": "PUBLIC",
  "createdAt": "2026-12-13T16:17:31.450Z",
  "gyms": [],
  "dateOfBirth": null,
  "ageGroup": null,
  "profileCompleted": false,
  "profileNextStep": "PROFILE_DETAILS",
  "guardianConsent": {
    "required": false,
    "status": "NOT_REQUIRED",
    "guardianPhoneMasked": null
  }
}
```

**Example request (A person imported by CSV, at their first sign-in: the membership is already ACTIVE)**

```http
GET /api/v1/auth/me HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (A person imported by CSV, at their first sign-in: the membership is already ACTIVE):** `200 OK`

```json
{
  "id": "b91e4775-bd4b-4675-b9d7-ba4b945dc266",
  "phone": "+919876543221",
  "phoneVerified": true,
  "email": "member@example.com",
  "smsAvailable": true,
  "username": null,
  "name": null,
  "avatarUrl": null,
  "bio": null,
  "privacy": "PUBLIC",
  "createdAt": "2026-12-13T16:17:41.196Z",
  "gyms": [
    {
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "gymName": "Iron Temple Gym",
      "role": "MEMBER",
      "status": "ACTIVE"
    }
  ],
  "dateOfBirth": null,
  "ageGroup": null,
  "profileCompleted": false,
  "profileNextStep": "PROFILE_DETAILS",
  "guardianConsent": {
    "required": false,
    "status": "NOT_REQUIRED",
    "guardianPhoneMasked": null
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | User id |
| `phone` | string, E.164, or null | Own number; null until one is added and verified (optional) |
| `phoneVerified` | boolean | false: no phone yet, so gym invitations made for a number cannot reach this account |
| `smsAvailable` | boolean | false while the server sends no text messages: hide "add a phone number"; under-18s cannot sign up |
| `email` | string, or null | The Google account's email, when Google marks it verified |
| `username` | string, or null | Lowercase username |
| `name` | string, or null | Full name |
| `avatarUrl` | string, or null | Avatar URL |
| `bio` | string, or null | Bio |
| `privacy` | string: PUBLIC or PRIVATE | Account privacy. People under 18 are always PRIVATE |
| `createdAt` | string, ISO 8601 date-time in UTC | When the account was created |
| `gyms` | array of objects | Memberships, oldest first. A person with two roles in one gym has two entries |
| `gyms[].gymId` | string, UUID | Gym id |
| `gyms[].gymName` | string | Gym name |
| `gyms[].role` | string: OWNER, TRAINER or MEMBER | Role |
| `gyms[].status` | string: INVITED, PENDING or ACTIVE | Status |
| `dateOfBirth` | string, YYYY-MM-DD, or null | Cannot change once saved |
| `ageGroup` | string: MINOR or ADULT, or null | MINOR is under 18; null until a date of birth is saved |
| `profileCompleted` | boolean | true when the person can create and join gyms and check in |
| `profileNextStep` | string: PROFILE_DETAILS, GUARDIAN_CONSENT, GUARDIAN_VERIFICATION or DONE | The screen the app should show next |
| `guardianConsent` | object | Guardian consent for people under 18 |
| `guardianConsent.required` | boolean | true for a minor |
| `guardianConsent.status` | string: NOT_REQUIRED, NOT_STARTED, PENDING or VERIFIED | Where the guardian step stands |
| `guardianConsent.guardianPhoneMasked` | string, or null | First 3 and last 4 characters of the guardian number |

**Error responses**

| Status | Code | When |
|---|---|---|
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/auth/me", "timestamp": "2026-12-13T16:17:35.026Z", "requestId": "2dcd734c-6ea0-45b5-b7da-b5e95f03b8eb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/auth/me", "timestamp": "2026-12-13T16:17:35.031Z", "requestId": "75ac9457-77dd-4749-85a9-40f283b66c2c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/auth/me", "timestamp": "2026-12-13T16:17:35.038Z", "requestId": "3f8aadaf-ec99-42f6-8d3e-b809ef40a20c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/auth/me", "timestamp": "2026-12-13T16:17:35.052Z", "requestId": "188b3a8c-4cdc-4b7f-918a-870b992d1f04"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/auth/me", "timestamp": "2026-12-13T16:17:35.065Z", "requestId": "1c9df8f7-e7ad-4b70-b7e1-492c9f3d9278"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/auth/me", "timestamp": "2026-12-13T16:17:35.083Z", "requestId": "7917768e-d605-4aaa-877e-8e1f7d1e7e56"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/auth/me", "timestamp": "2026-12-13T16:17:35.094Z", "requestId": "70cbf11e-ccfb-42de-9714-c60fbdef2a85"}
```

## POST /auth/refresh: Get new tokens

- **Method and path:** `POST /api/v1/auth/refresh`
- **Access:** Public: no token. The refresh token in the body is the credential.
- **What it does:** Swaps a refresh token for a new access token and a new refresh token. Both old tokens stop working at once, so store both new ones and never send two refreshes at the same time. Sending a used token again is treated as theft and ends all sessions of the user.
- **Database:** Ends the old session and creates a new one. Links prepared memberships, as at sign-in. On reuse: ends every session of the user and writes `auth.refresh_reuse_detected` to the audit log.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `refreshToken` | string | Yes | none | 1 to 512 characters |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/auth/refresh HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "refreshToken": "foHVAZJmjsU8RixNX-hZgNfbMBiqv2fYreV0JYFqoOU"
}
```

**Success response:** `200 OK`

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJiY2MzOTBhNi0wNjY5LTQyZmQtYjRkOC1mYzkxNGM2MTE4NzgiLCJzaWQiOiIyMGJhMWZkMi1iNjE2LTQ2YjMtOGMxMS1iY2E2MmM3YWQ1NGIiLCJpYXQiOjE3OTcxNzg2NTQsImV4cCI6MTc5NzE3OTU1NH0.I8xWrJtgK1ttqhBK8oPra6IP6DR7w-2HTQ33OjTE5rA",
  "refreshToken": "yjdExiGED_it5JdFBHtGjlPNIGIU3E068NNlf_-mSSc",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "refreshExpiresAt": "2027-01-12T16:17:34.625Z"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `accessToken` | string, JWT (HS256) | Send as `Authorization: Bearer`. Lives 900 seconds |
| `refreshToken` | string, 43 characters (base64url) | Works exactly once. Keep it in secure storage |
| `tokenType` | string: Bearer | Always `Bearer` |
| `expiresIn` | integer | Access token lifetime in seconds (900 by default) |
| `refreshExpiresAt` | string, ISO 8601 date-time in UTC | When the refresh token stops working (30 days by default) |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | refreshToken is missing or empty |
| 401 Unauthorized | `REFRESH_TOKEN_REUSED` | The token was used before. Every session of this user is ended |
| 401 Unauthorized | `REFRESH_TOKEN_INVALID` | Unknown token, or one ended by logout |
| 401 Unauthorized | `REFRESH_TOKEN_EXPIRED` | 30 days passed without a refresh |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account status is SUSPENDED |
| 403 Forbidden | `ACCOUNT_DELETED` | The account status is DELETED |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "refreshToken", "message": "Invalid input: expected string, received undefined"}], "path": "/api/v1/auth/refresh", "timestamp": "2026-12-13T16:17:34.660Z", "requestId": "638b88fa-4bf0-4d99-84f3-3adf00d1cf8c"}
{"statusCode": 401, "error": "Unauthorized", "code": "REFRESH_TOKEN_REUSED", "message": "Your session was ended for security reasons. Please sign in again.", "path": "/api/v1/auth/refresh", "timestamp": "2026-12-13T16:17:34.653Z", "requestId": "9d837407-dfee-4965-b9aa-4fc8438e4a77"}
{"statusCode": 401, "error": "Unauthorized", "code": "REFRESH_TOKEN_INVALID", "message": "Invalid refresh token. Please sign in again.", "path": "/api/v1/auth/refresh", "timestamp": "2026-12-13T16:17:34.656Z", "requestId": "faaecc90-6056-496a-93bb-a11760fef839"}
{"statusCode": 401, "error": "Unauthorized", "code": "REFRESH_TOKEN_EXPIRED", "message": "Your session has expired. Please sign in again.", "path": "/api/v1/auth/refresh", "timestamp": "2026-12-13T16:17:34.851Z", "requestId": "e18cfffa-a279-4de7-81de-36b3359cd77a"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/auth/refresh", "timestamp": "2026-12-13T16:17:34.371Z", "requestId": "0f47c7f1-3edd-46d2-8c59-d8e29873e785"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/auth/refresh", "timestamp": "2026-12-13T16:17:34.565Z", "requestId": "f087d110-bb5e-4d67-831c-457188823f46"}
```

## POST /auth/logout: Sign out of this device

- **Method and path:** `POST /api/v1/auth/logout`
- **Access:** Public: no token. The refresh token in the body is the credential.
- **What it does:** Ends the session of this refresh token. Always answers 204 for a well-formed body, known token or not, so it reveals nothing.
- **Database:** Ends the session and replaces its stored token hash, so the old token later counts as invalid, not as reused.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `refreshToken` | string | Yes | none | 1 to 512 characters |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/auth/logout HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "refreshToken": "QhkrDh1WFKRCGRGlSURe7sAsoPnhusexCVYI7S-L_W4"
}
```

**Success response:** `204 No Content`

The response has no body.

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | refreshToken is missing or empty |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "refreshToken", "message": "Invalid input: expected string, received undefined"}], "path": "/api/v1/auth/logout", "timestamp": "2026-12-13T16:17:34.894Z", "requestId": "fe156062-4d85-47b4-a613-a6e2cb6a7dfc"}
```

## POST /auth/logout-all: Sign out of every device

- **Method and path:** `POST /api/v1/auth/logout-all`
- **Access:** Any signed-in user.
- **What it does:** Ends all sessions of the user, including the one making the call. No request body.
- **Database:** Ends every active session of the user.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**: none

**Example request**

```http
POST /api/v1/auth/logout-all HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "revokedSessions": 3
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `revokedSessions` | integer | How many sessions were ended |

**Error responses**

| Status | Code | When |
|---|---|---|
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/auth/logout-all", "timestamp": "2026-12-13T16:17:35.098Z", "requestId": "0dc422a1-9116-446c-bb93-d435af7590a4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/auth/logout-all", "timestamp": "2026-12-13T16:17:35.102Z", "requestId": "584cbf49-4737-4ed6-9608-65b8791cc4c1"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/auth/logout-all", "timestamp": "2026-12-13T16:17:35.109Z", "requestId": "8ee59038-fca4-4916-a045-df2f0cb61a87"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/auth/logout-all", "timestamp": "2026-12-13T16:17:35.119Z", "requestId": "e79d42c8-c521-4f70-b7a8-100b8880510c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/auth/logout-all", "timestamp": "2026-12-13T16:17:35.130Z", "requestId": "e610ff20-ef2f-4f35-af90-53e646a31b1d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/auth/logout-all", "timestamp": "2026-12-13T16:17:35.140Z", "requestId": "7bea3188-9ebe-4365-a8e3-e7278d201699"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/auth/logout-all", "timestamp": "2026-12-13T16:17:35.149Z", "requestId": "b7d22071-61b8-4953-9fd7-74b5e46a98eb"}
```

## GET /users/username-available: Check a username

- **Method and path:** `GET /api/v1/users/username-available`
- **Access:** Any signed-in user.
- **What it does:** Tells whether the username is free. The user's own username counts as available. A username that breaks a rule answers 400 with the reason.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `username` | string | Yes | none | 3 to 30 characters: letters, digits, `_` and `.`. No dot at the start or end, no two dots in a row, not a reserved word |

**Request body**: none

**Example request**

```http
GET /api/v1/users/username-available?username=asha.rao HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "username": "asha.rao",
  "available": true
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `username` | string | The username after lowercasing and trimming |
| `available` | boolean | Free to use |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | The username breaks a rule or is reserved |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "username", "message": "Username cannot start or end with a dot"}], "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:36.918Z", "requestId": "0ad7be3e-0c42-4cdf-a7e8-5136b346e78a"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:35.153Z", "requestId": "16b517fe-8dfb-4294-a3a0-37c7a343bd1b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:35.155Z", "requestId": "6690e954-5a1f-4d4e-8282-e08a80b53abb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:35.159Z", "requestId": "4d49273e-1619-4394-87e4-4ae76006f5aa"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:35.165Z", "requestId": "aedf6947-ce4e-42d2-96bb-8636700e451c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:35.172Z", "requestId": "fe3c1044-3f42-4da6-bbf9-e3eca59cf25c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:35.179Z", "requestId": "5c9396e6-99c8-4944-9fe9-b0c1751c1a03"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/username-available", "timestamp": "2026-12-13T16:17:35.188Z", "requestId": "f89f044d-977b-4250-a497-dbde8e432087"}
```

## PUT /users/me/profile: Set up the profile

- **Method and path:** `PUT /api/v1/users/me/profile`
- **Access:** Any signed-in user.
- **What it does:** First-time setup, allowed until the profile is complete. Adults finish in this call. People aged 10 to 17 are saved as PRIVATE and stay incomplete until a guardian confirms. Under 10 is refused. The date of birth cannot change once saved.
- **Database:** Updates the `users` row.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `name` | string | Yes | none | 2 to 60 characters after trimming; no control characters; repeated spaces become one |
| `username` | string | Yes | none | 3 to 30 characters: `a-z`, `0-9`, `_` and `.`. Lowercased. No dot at the start or end, no two dots in a row, not a reserved word, unique |
| `dateOfBirth` | string, YYYY-MM-DD | Yes | none | A real date, not in the future; age 10 to 100 in IST |
| `bio` | string | No | null | At most 150 characters; line breaks allowed; `""` clears it |

Unknown fields are ignored.

**Example request (Adult: complete in one call)**

```http
PUT /api/v1/users/me/profile HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "Asha Rao",
  "username": "asha.rao",
  "dateOfBirth": "1990-05-20",
  "bio": "Owner and head coach"
}
```

**Success response (Adult: complete in one call):** `200 OK`

```json
{
  "id": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
  "username": "asha.rao",
  "name": "Asha Rao",
  "bio": "Owner and head coach",
  "privacy": "PUBLIC",
  "dateOfBirth": "1990-05-20",
  "ageGroup": "ADULT",
  "profileCompleted": true,
  "profileNextStep": "DONE",
  "guardianConsent": {
    "required": false,
    "status": "NOT_REQUIRED",
    "guardianPhoneMasked": null
  }
}
```

**Example request (Age 10 to 17: saved, but a guardian must still confirm)**

```http
PUT /api/v1/users/me/profile HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "Arjun Das",
  "username": "arjun.das",
  "dateOfBirth": "2011-01-15"
}
```

**Success response (Age 10 to 17: saved, but a guardian must still confirm):** `200 OK`

```json
{
  "id": "91191a4a-7dea-439e-958f-46cf5e4a4e74",
  "username": "arjun.das",
  "name": "Arjun Das",
  "bio": null,
  "privacy": "PRIVATE",
  "dateOfBirth": "2011-01-15",
  "ageGroup": "MINOR",
  "profileCompleted": false,
  "profileNextStep": "GUARDIAN_CONSENT",
  "guardianConsent": {
    "required": true,
    "status": "NOT_STARTED",
    "guardianPhoneMasked": null
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | User id |
| `username` | string, or null | Lowercase username |
| `name` | string, or null | Full name |
| `bio` | string, or null | Bio |
| `privacy` | string: PUBLIC or PRIVATE | Account privacy. People under 18 are always PRIVATE |
| `dateOfBirth` | string, YYYY-MM-DD, or null | Cannot change once saved |
| `ageGroup` | string: MINOR or ADULT, or null | MINOR is under 18; null until a date of birth is saved |
| `profileCompleted` | boolean | true when the person can create and join gyms and check in |
| `profileNextStep` | string: PROFILE_DETAILS, GUARDIAN_CONSENT, GUARDIAN_VERIFICATION or DONE | The screen the app should show next |
| `guardianConsent` | object | Guardian consent for people under 18 |
| `guardianConsent.required` | boolean | true for a minor |
| `guardianConsent.status` | string: NOT_REQUIRED, NOT_STARTED, PENDING or VERIFIED | Where the guardian step stands |
| `guardianConsent.guardianPhoneMasked` | string, or null | First 3 and last 4 characters of the guardian number |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A field is missing or breaks a rule |
| 400 Bad Request | `DATE_OF_BIRTH_INVALID` | The date is in the future or more than 100 years ago |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `AGE_TOO_YOUNG` | The person is under 10 |
| 403 Forbidden | `MINORS_NOT_SUPPORTED` | The person is under 18 and the server sends no text messages yet, so guardian consent is impossible. Nothing is saved |
| 409 Conflict | `PROFILE_ALREADY_COMPLETED` | The profile is already complete: use PATCH |
| 409 Conflict | `USERNAME_TAKEN` | Someone else has this username |
| 409 Conflict | `DATE_OF_BIRTH_LOCKED` | A different date of birth was saved earlier |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "name", "message": "Name must be at least 2 characters"}, {"field": "username", "message": "Username must be at least 3 characters"}, {"field": "dateOfBirth", "message": "Use the format YYYY-MM-DD with a real calendar date"}], "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:36.924Z", "requestId": "b6c48493-1536-4982-905a-d9b2184d3529"}
{"statusCode": 400, "error": "Bad Request", "code": "DATE_OF_BIRTH_INVALID", "message": "Please enter a valid date of birth.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:36.930Z", "requestId": "c5ac4bf3-cb85-4c97-8cb1-64b6b98e3975"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.193Z", "requestId": "d53cc9f2-4ab6-4413-a03d-72f02682c298"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.208Z", "requestId": "8dd4a50e-821c-41b0-a4df-129eaaf29447"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.215Z", "requestId": "fc6a2b41-efa2-4309-a4eb-58428d713465"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.221Z", "requestId": "3cc235ca-0293-4bd2-8ae7-5d7e3a7163d4"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.228Z", "requestId": "276fbe76-3c0c-41ff-b783-f901f28a4d48"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.235Z", "requestId": "6085dbd0-7782-4e35-a699-150d78ea3070"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.241Z", "requestId": "46c3b940-2517-40e5-8a55-59d83a785760"}
{"statusCode": 403, "error": "Forbidden", "code": "AGE_TOO_YOUNG", "message": "You must be at least 10 years old to use CALFIT.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:36.936Z", "requestId": "d7dab093-82a2-4211-bc07-b594598cc8cd"}
{"statusCode": 409, "error": "Conflict", "code": "PROFILE_ALREADY_COMPLETED", "message": "Your profile is already set up. Use PATCH /users/me/profile to edit it.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:36.959Z", "requestId": "e3bcec97-fe1d-478c-b221-5eba2455f8cb"}
{"statusCode": 409, "error": "Conflict", "code": "USERNAME_TAKEN", "message": "This username is already taken.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:37.126Z", "requestId": "8e1802bb-078a-46d3-856f-e164ede194fe"}
{"statusCode": 409, "error": "Conflict", "code": "DATE_OF_BIRTH_LOCKED", "message": "Your date of birth cannot be changed once saved. Contact support if it is wrong.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:37.184Z", "requestId": "249c1146-fbab-45de-bc95-7240d55caf5b"}
```

## PATCH /users/me/profile: Edit the profile

- **Method and path:** `PATCH /api/v1/users/me/profile`
- **Access:** Any signed-in user with a completed profile.
- **What it does:** Send only the fields to change. The username can change once every 30 days. People under 18 cannot be PUBLIC.
- **Database:** Updates the `users` row. A username change writes `user.username_changed` to the audit log, which starts the 30 days.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `name` | string | No | none | 2 to 60 characters after trimming; no control characters; repeated spaces become one |
| `username` | string | No | none | 3 to 30 characters: `a-z`, `0-9`, `_` and `.`. Lowercased. No dot at the start or end, no two dots in a row, not a reserved word, unique |
| `bio` | string | No | none | At most 150 characters; `""` clears it |
| `privacy` | string | No | none | `PUBLIC` or `PRIVATE` |

Unknown fields, including `dateOfBirth`, are refused. At least one field is required.

**Example request**

```http
PATCH /api/v1/users/me/profile HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "bio": "Owner and head coach at Iron Temple",
  "privacy": "PUBLIC"
}
```

**Success response:** `200 OK`

```json
{
  "id": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
  "username": "asha.rao",
  "name": "Asha Rao",
  "bio": "Owner and head coach at Iron Temple",
  "privacy": "PUBLIC",
  "dateOfBirth": "1990-05-20",
  "ageGroup": "ADULT",
  "profileCompleted": true,
  "profileNextStep": "DONE",
  "guardianConsent": {
    "required": false,
    "status": "NOT_REQUIRED",
    "guardianPhoneMasked": null
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | User id |
| `username` | string, or null | Lowercase username |
| `name` | string, or null | Full name |
| `bio` | string, or null | Bio |
| `privacy` | string: PUBLIC or PRIVATE | Account privacy. People under 18 are always PRIVATE |
| `dateOfBirth` | string, YYYY-MM-DD, or null | Cannot change once saved |
| `ageGroup` | string: MINOR or ADULT, or null | MINOR is under 18; null until a date of birth is saved |
| `profileCompleted` | boolean | true when the person can create and join gyms and check in |
| `profileNextStep` | string: PROFILE_DETAILS, GUARDIAN_CONSENT, GUARDIAN_VERIFICATION or DONE | The screen the app should show next |
| `guardianConsent` | object | Guardian consent for people under 18 |
| `guardianConsent.required` | boolean | true for a minor |
| `guardianConsent.status` | string: NOT_REQUIRED, NOT_STARTED, PENDING or VERIFIED | Where the guardian step stands |
| `guardianConsent.guardianPhoneMasked` | string, or null | First 3 and last 4 characters of the guardian number |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | An unknown field (dateOfBirth is one), an empty body, or a rule is broken |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `MINOR_MUST_BE_PRIVATE` | The user is under 18 |
| 409 Conflict | `PROFILE_NOT_COMPLETED` | The profile was never completed |
| 409 Conflict | `USERNAME_TAKEN` | Someone else has this username |
| 429 Too Many Requests | `USERNAME_CHANGE_TOO_SOON` | The username changed less than 30 days ago |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"message": "Unrecognized key: \"dateOfBirth\""}, {"message": "Provide at least one field to update"}], "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:37.863Z", "requestId": "ee6dd807-9b08-4c59-90cb-41e6c5e8aa5c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.244Z", "requestId": "12ae9e2c-1126-4d15-85f7-419b54036c90"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.246Z", "requestId": "0ede392c-1763-4ca3-be32-56599068fba3"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.250Z", "requestId": "e1d3924f-c1c3-4769-ad8c-1be496c3b4ab"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.257Z", "requestId": "5c13fab4-63f4-444e-98c1-d976a6b6445c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.263Z", "requestId": "f12c51e3-0857-4c7f-aac6-97dcb6444e0c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.270Z", "requestId": "488168e4-3e08-43dc-a265-7db46df6343f"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:35.276Z", "requestId": "3ea881e4-fba3-495b-99c8-7f8d2bf76ed5"}
{"statusCode": 403, "error": "Forbidden", "code": "MINOR_MUST_BE_PRIVATE", "message": "Accounts of people under 18 stay private.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:37.869Z", "requestId": "ab5084ab-939a-42f8-9efa-93470e60356e"}
{"statusCode": 409, "error": "Conflict", "code": "PROFILE_NOT_COMPLETED", "message": "Finish setting up your profile first.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:36.908Z", "requestId": "3117b0ad-3e3b-40b4-9a17-a6a9371e26a0"}
{"statusCode": 409, "error": "Conflict", "code": "USERNAME_TAKEN", "message": "This username is already taken.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:37.881Z", "requestId": "1e90c894-5352-4465-a936-6d272f87cb81"}
{"statusCode": 429, "error": "Too Many Requests", "code": "USERNAME_CHANGE_TOO_SOON", "message": "You can change your username again on 2027-01-12.", "path": "/api/v1/users/me/profile", "timestamp": "2026-12-13T16:17:37.902Z", "requestId": "227756a0-b6ca-49c3-bf0d-a03dce4e4f93"}
```

## POST /users/me/guardian: Ask for guardian consent

- **Method and path:** `POST /api/v1/users/me/guardian`
- **Access:** Any signed-in user aged 10 to 17 whose profile details are saved.
- **What it does:** For people aged 10 to 17. Sends a code to the guardian. It proves control of that phone number, not legal guardianship. Calling it again replaces the guardian details. The limits are the same as for sign-in codes.
- **Database:** Creates or replaces the `parental_consents` row and creates an `otp_requests` row.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `guardianName` | string | Yes | none | 2 to 60 characters after trimming; no control characters; repeated spaces become one |
| `guardianPhone` | string, E.164 | Yes | none | `+`, then 8 to 15 digits, first digit not 0. Indian numbers: `+91` and 10 digits starting with 6 to 9. Trimmed. Must differ from the user's own number |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/users/me/guardian HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "guardianName": "Sunita Das",
  "guardianPhone": "+919876543299"
}
```

**Success response:** `200 OK`

```json
{
  "guardianPhoneMasked": "+91******3299",
  "expiresInSeconds": 300,
  "resendAfterSeconds": 0
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `guardianPhoneMasked` | string | Masked guardian number |
| `expiresInSeconds` | integer | How long the code works (300 by default) |
| `resendAfterSeconds` | integer | Wait this long before asking for another code (30 by default; the capture server used 0) |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A field is missing or breaks a rule |
| 400 Bad Request | `GUARDIAN_PHONE_INVALID` | The guardian's number is the user's own number |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 409 Conflict | `PROFILE_DETAILS_REQUIRED` | No date of birth saved yet: call PUT /users/me/profile first |
| 409 Conflict | `GUARDIAN_NOT_REQUIRED` | The user is 18 or older |
| 409 Conflict | `GUARDIAN_ALREADY_VERIFIED` | Consent is already recorded |
| 429 Too Many Requests | `OTP_RESEND_TOO_SOON` | Less than 30 seconds since the last code to this number |
| 429 Too Many Requests | `OTP_PHONE_LIMIT_REACHED` | 5 codes were sent to this number in the last hour |
| 429 Too Many Requests | `OTP_IP_LIMIT_REACHED` | 20 codes were requested from this IP address in the last hour |
| 503 Service Unavailable | `OTP_SEND_FAILED` | The SMS provider failed |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "guardianName", "message": "Name must be at least 2 characters"}, {"field": "guardianPhone", "message": "Phone number must be in international format, e.g. +919876543210"}], "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.189Z", "requestId": "3b65f3c4-6dae-4556-a9f6-4375f7f3c7d5"}
{"statusCode": 400, "error": "Bad Request", "code": "GUARDIAN_PHONE_INVALID", "message": "The guardian's phone number must be different from your own.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.198Z", "requestId": "4c02bbe2-7bb2-4df3-87b7-6e75ef052f99"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:35.279Z", "requestId": "ffda8e83-35f7-41e9-a7bf-c6965131d4f4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:35.282Z", "requestId": "9cf4845d-ab02-4876-adc7-ff4e2e6a7ac4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:35.286Z", "requestId": "195d9174-95cf-44cb-bf97-65cfc2cdec2e"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:35.292Z", "requestId": "2d9d836b-2b33-452c-b7f6-59cd15f4e70b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:35.299Z", "requestId": "89d81721-b248-4cca-8864-e3fc385b39f5"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:35.306Z", "requestId": "2e877fbe-a12b-4190-beda-c9f10c291561"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:35.312Z", "requestId": "69f985d1-550a-407e-9b4b-1fa058ca4201"}
{"statusCode": 409, "error": "Conflict", "code": "PROFILE_DETAILS_REQUIRED", "message": "Save your profile details, including your date of birth, first.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.155Z", "requestId": "535e62d4-627a-4c84-a117-52665dd29794"}
{"statusCode": 409, "error": "Conflict", "code": "GUARDIAN_NOT_REQUIRED", "message": "Guardian consent is not required for this account.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.206Z", "requestId": "db8ca965-2066-4771-95a2-a90cb37c8e1d"}
{"statusCode": 409, "error": "Conflict", "code": "GUARDIAN_ALREADY_VERIFIED", "message": "Guardian consent is already recorded.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.848Z", "requestId": "b0706c62-fcb1-459f-b33b-8219ca145fc1"}
{"statusCode": 429, "error": "Too Many Requests", "code": "OTP_RESEND_TOO_SOON", "message": "Please wait 30 seconds before requesting another code.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.336Z", "requestId": "e6f873c5-dc1a-4193-a98a-491da7d668f4"}
{"statusCode": 429, "error": "Too Many Requests", "code": "OTP_PHONE_LIMIT_REACHED", "message": "Too many codes requested for this number. Please try again later.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.423Z", "requestId": "3cd43617-a8e2-476f-a81e-9215913c78d3"}
{"statusCode": 429, "error": "Too Many Requests", "code": "OTP_IP_LIMIT_REACHED", "message": "Too many codes requested from this network. Please try again later.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.604Z", "requestId": "3b1b8a76-0096-4a88-9b71-6a79df562aa2"}
{"statusCode": 503, "error": "Service Unavailable", "code": "OTP_SEND_FAILED", "message": "Could not send the code. Please try again.", "path": "/api/v1/users/me/guardian", "timestamp": "2026-12-13T16:17:37.515Z", "requestId": "89c4316d-98ab-4097-b4f2-cd64fc05860b"}
```

## POST /users/me/guardian/verify: Confirm the guardian code

- **Method and path:** `POST /api/v1/users/me/guardian/verify`
- **Access:** Any signed-in user who asked for guardian consent.
- **What it does:** Enter the code the guardian received. The profile becomes complete.
- **Database:** Marks the consent verified, writes a PARENTAL consent record and completes the profile.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `code` | string, 6 digits | Yes | none | Exactly 6 digits |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/users/me/guardian/verify HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "code": "123456"
}
```

**Success response:** `200 OK`

```json
{
  "id": "91191a4a-7dea-439e-958f-46cf5e4a4e74",
  "username": "arjun.das",
  "name": "Arjun Das",
  "bio": null,
  "privacy": "PRIVATE",
  "dateOfBirth": "2011-01-15",
  "ageGroup": "MINOR",
  "profileCompleted": true,
  "profileNextStep": "DONE",
  "guardianConsent": {
    "required": true,
    "status": "VERIFIED",
    "guardianPhoneMasked": "+91******3299"
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | User id |
| `username` | string, or null | Lowercase username |
| `name` | string, or null | Full name |
| `bio` | string, or null | Bio |
| `privacy` | string: PUBLIC or PRIVATE | Account privacy. People under 18 are always PRIVATE |
| `dateOfBirth` | string, YYYY-MM-DD, or null | Cannot change once saved |
| `ageGroup` | string: MINOR or ADULT, or null | MINOR is under 18; null until a date of birth is saved |
| `profileCompleted` | boolean | true when the person can create and join gyms and check in |
| `profileNextStep` | string: PROFILE_DETAILS, GUARDIAN_CONSENT, GUARDIAN_VERIFICATION or DONE | The screen the app should show next |
| `guardianConsent` | object | Guardian consent for people under 18 |
| `guardianConsent.required` | boolean | true for a minor |
| `guardianConsent.status` | string: NOT_REQUIRED, NOT_STARTED, PENDING or VERIFIED | Where the guardian step stands |
| `guardianConsent.guardianPhoneMasked` | string, or null | First 3 and last 4 characters of the guardian number |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | The code is not 6 digits |
| 400 Bad Request | `OTP_INVALID` | Wrong code; attempts are counted |
| 400 Bad Request | `OTP_EXPIRED` | The code is older than 5 minutes or was already used |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 409 Conflict | `GUARDIAN_NOT_REQUESTED` | POST /users/me/guardian was never called |
| 409 Conflict | `GUARDIAN_ALREADY_VERIFIED` | Consent is already recorded |
| 429 Too Many Requests | `OTP_ATTEMPTS_EXCEEDED` | 5 attempts were already made on this code |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "code", "message": "OTP must be exactly 6 digits"}], "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:37.685Z", "requestId": "8857784c-8a60-4d48-a6e0-4d917aea19fe"}
{"statusCode": 400, "error": "Bad Request", "code": "OTP_INVALID", "message": "The code is incorrect.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:37.694Z", "requestId": "3c0abd2c-44b6-42b8-8e42-e5291303e9fa"}
{"statusCode": 400, "error": "Bad Request", "code": "OTP_EXPIRED", "message": "This code has expired or was not requested. Please request a new one.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:37.808Z", "requestId": "960f817b-39d9-489e-8fa6-0b8c58ea892c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:35.315Z", "requestId": "904d8158-d8b7-4688-95e6-85f5a3868646"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:35.317Z", "requestId": "988abc9e-8f5e-42b4-a918-cd81897e8001"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:35.321Z", "requestId": "de8b93bb-11ee-45ef-9f9c-dadf214006bc"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:35.327Z", "requestId": "ed34f468-ba73-4d48-9d58-4ed9ba49b111"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:35.334Z", "requestId": "0c0acf13-c3f9-480e-9396-d2d1f78a93d0"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:35.340Z", "requestId": "657d9187-c952-4b00-8f81-775c8db23661"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:35.347Z", "requestId": "82261b5c-3f55-450f-a138-614fff5cf72d"}
{"statusCode": 409, "error": "Conflict", "code": "GUARDIAN_NOT_REQUESTED", "message": "Ask for a guardian code first.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:37.163Z", "requestId": "7245753b-2add-46f6-a6da-32a16fa2c390"}
{"statusCode": 409, "error": "Conflict", "code": "GUARDIAN_ALREADY_VERIFIED", "message": "Guardian consent is already recorded.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:37.842Z", "requestId": "014ac54c-c86c-4bb1-b5df-a19608a0006a"}
{"statusCode": 429, "error": "Too Many Requests", "code": "OTP_ATTEMPTS_EXCEEDED", "message": "Too many incorrect attempts. Please request a new code.", "path": "/api/v1/users/me/guardian/verify", "timestamp": "2026-12-13T16:17:37.736Z", "requestId": "1d0f8c24-dfa3-4355-906f-21638d797295"}
```


## DELETE /users/me: Delete the account

- **What it does:** Deletes the signed-in person for good and signs out every device. Fee, payment and attendance records stay with the gym under the name "Deleted account". Signing in with the same Google account later creates a new, empty account.
- **Body:** `{ "confirm": "DELETE", "closeGyms": false }`. Unknown fields are refused.
- **Success:** 204, no body. Every token stops working at once.
- **Errors:** 400 `VALIDATION_FAILED`; 409 `GYMS_WILL_CLOSE` when the person is the only owner of a gym (the message names it). Ask, then send `closeGyms: true`: the gym becomes suspended.
