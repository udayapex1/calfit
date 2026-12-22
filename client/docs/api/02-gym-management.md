# Gym management

Creating and editing gyms, joining by code, join requests and the owner dashboard. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`POST /gyms`](#post-gyms-create-a-gym) | Create a gym | Any signed-in user aged 18 or more, with a completed profile |
| [`GET /gyms/preview`](#get-gymspreview-preview-a-gym-by-its-code) | Preview a gym by its code | Any signed-in user |
| [`POST /gyms/join`](#post-gymsjoin-ask-to-join-a-gym) | Ask to join a gym | Any signed-in user with a completed profile |
| [`GET /gyms/{gymId}`](#get-gymsgymid-gym-details) | Gym details | Anyone active in the gym: member, trainer or owner |
| [`PATCH /gyms/{gymId}`](#patch-gymsgymid-edit-the-gym) | Edit the gym | Owner of the gym |
| [`GET /gyms/{gymId}/join-requests`](#get-gymsgymidjoin-requests-list-join-requests) | List join requests | Owner of the gym |
| [`POST /gyms/{gymId}/join-requests/{memberId}/approve`](#post-gymsgymidjoin-requestsmemberidapprove-approve-a-join-request) | Approve a join request | Owner of the gym |
| [`POST /gyms/{gymId}/join-requests/{memberId}/reject`](#post-gymsgymidjoin-requestsmemberidreject-reject-a-join-request) | Reject a join request | Owner of the gym |
| [`GET /gyms/{gymId}/dashboard`](#get-gymsgymiddashboard-dashboard-today-and-this-month) | Dashboard: today and this month | Owner of the gym |
| [`GET /gyms/{gymId}/dashboard/quiet-members`](#get-gymsgymiddashboardquiet-members-dashboard-quiet-members) | Dashboard: quiet members | Owner of the gym |
| [`GET /gyms/{gymId}/dashboard/trends`](#get-gymsgymiddashboardtrends-dashboard-monthly-trends) | Dashboard: monthly trends | Owner of the gym |

## POST /gyms: Create a gym

- **Method and path:** `POST /api/v1/gyms`
- **Access:** Any signed-in user aged 18 or more, with a completed profile.
- **What it does:** Needs a completed profile and age 18 or more. A person can own 3 gyms. The gym starts a free trial of 2 calendar months.
- **Database:** In one transaction: creates the gym with a 6-character code and a secret for QR codes, the OWNER membership, the TRIAL subscription (Rs 499 per month, 1,000 WhatsApp messages), default reminder settings, and a `gym.created` audit entry.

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
| `name` | string | Yes | none | 2 to 80 characters; one line |
| `description` | string | No | null | At most 500 characters; line breaks allowed; `""` clears it |
| `address` | string | No | null | At most 200 characters; `""` clears it |
| `city` | string | Yes | none | 2 to 60 characters; one line |
| `state` | string | No | null | At most 60 characters; `""` clears it |
| `pincode` | string | No | null | Exactly 6 digits; `""` clears it |
| `latitude` | number | Yes | none | -90 to 90. Latitude 0 with longitude 0 is refused |
| `longitude` | number | Yes | none | -180 to 180 |
| `checkInRadiusM` | integer | No | 150 | 50 to 500 |
| `timings` | object | No | null | Only the keys `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`. `{}` clears the schedule |
| `timings.mon to timings.sun` | array of `["HH:MM","HH:MM"]` pairs | No | none | 24-hour times; at most 4 periods per day; each must end after it starts; periods may not overlap |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "Iron Temple Gym",
  "description": "Strength and conditioning since 2015",
  "address": "12 Wright Town",
  "city": "Jabalpur",
  "state": "Madhya Pradesh",
  "pincode": "482002",
  "latitude": 23.1672,
  "longitude": 79.9336,
  "checkInRadiusM": 150,
  "timings": {
    "mon": [
      [
        "06:00",
        "10:00"
      ],
      [
        "17:00",
        "22:00"
      ]
    ],
    "sat": [
      [
        "07:00",
        "12:00"
      ]
    ]
  }
}
```

**Success response:** `201 Created`

```json
{
  "id": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "name": "Iron Temple Gym",
  "description": "Strength and conditioning since 2015",
  "address": "12 Wright Town",
  "city": "Jabalpur",
  "state": "Madhya Pradesh",
  "pincode": "482002",
  "latitude": 23.1672,
  "longitude": 79.9336,
  "checkInRadiusM": 150,
  "timezone": "Asia/Kolkata",
  "timings": {
    "mon": [
      [
        "06:00",
        "10:00"
      ],
      [
        "17:00",
        "22:00"
      ]
    ],
    "sat": [
      [
        "07:00",
        "12:00"
      ]
    ]
  },
  "logoUrl": null,
  "coverUrl": null,
  "photos": [],
  "isVerified": false,
  "status": "ACTIVE",
  "createdAt": "2026-12-13T16:17:37.949Z",
  "myRole": "OWNER",
  "myRoles": [
    "OWNER"
  ],
  "code": "RW9CRC",
  "pendingJoinRequests": 0,
  "subscription": {
    "status": "TRIAL",
    "trialEndsAt": "2027-02-13T16:17:37.948Z",
    "trialDaysLeft": 62,
    "currentPeriodEnd": null,
    "graceEndsAt": null,
    "pricePerMonth": 499,
    "monthlyMessageLimit": 1000
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | Gym id |
| `name` | string | Gym name |
| `description` | string, or null | Description |
| `address` | string, or null | Street address |
| `city` | string, or null | City |
| `state` | string, or null | State |
| `pincode` | string, 6 digits, or null | Pincode |
| `latitude` | number | Latitude of the gym |
| `longitude` | number | Longitude of the gym |
| `checkInRadiusM` | integer | How far from the gym, in metres, a QR check-in is accepted |
| `timezone` | string: Asia/Kolkata | Time zone of the gym |
| `timings` | object, or null | Opening periods per day: keys `mon` to `sun`, each an array of `["HH:MM","HH:MM"]` pairs; null when never set |
| `logoUrl` | string, or null | Logo URL. No route sets it yet |
| `coverUrl` | string, or null | Cover image URL. No route sets it yet |
| `isVerified` | boolean | Verified by CALFIT. No route sets it yet |
| `status` | string: ACTIVE or SUSPENDED | Gym status |
| `createdAt` | string, ISO 8601 date-time in UTC | When the gym was created |
| `myRole` | string: OWNER, TRAINER or MEMBER | Your highest active role here |
| `myRoles` | array of strings | All your active roles here |
| `code` | string, 6 characters | Owner only. The join code |
| `pendingJoinRequests` | integer | Owner only. Requests waiting for a decision |
| `subscription` | object, or null | Owner only |
| `subscription.status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | A trial whose end has passed shows READ_ONLY at once |
| `subscription.trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `subscription.trialDaysLeft` | integer, or null | Days left, rounded up; null when not on trial |
| `subscription.currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |
| `subscription.graceEndsAt` | string, ISO 8601 date-time in UTC, or null | End of the grace period |
| `subscription.pricePerMonth` | number | Rupees per month (499) |
| `subscription.monthlyMessageLimit` | integer | WhatsApp messages per month (1000) |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A field is missing or breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_OWNER_MUST_BE_ADULT` | The user is under 18 |
| 403 Forbidden | `GYM_LIMIT_REACHED` | The user already owns 3 gyms |
| 409 Conflict | `PROFILE_NOT_COMPLETED` | The profile is not complete |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "name", "message": "Name must be at least 2 characters"}, {"field": "checkInRadiusM", "message": "Check-in radius must be 50-500 metres"}, {"field": "latitude", "message": "Enter the real location of the gym"}], "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:37.940Z", "requestId": "8956b4a3-d441-4494-aee6-0235349c467b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:35.349Z", "requestId": "cef01558-6ade-492a-87a6-601dcb9396dc"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:35.352Z", "requestId": "680ecd41-cbed-49ee-8ecf-d996a7d0b42f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:35.357Z", "requestId": "3057f2a4-3dae-41c9-9646-8d05a76e9234"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:35.363Z", "requestId": "732244dd-a2b5-4dd5-b311-284bf48aa1cb"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:35.369Z", "requestId": "87019425-e2f2-4b0b-b45f-9edad46b0edc"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:35.376Z", "requestId": "46b8066e-e8b6-4866-9cd1-052a01e5dd04"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:35.383Z", "requestId": "7e50df7e-45c7-4f3b-bf0a-a3240ffb3279"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_OWNER_MUST_BE_ADULT", "message": "You must be at least 18 years old to create a gym.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:37.935Z", "requestId": "6d1d90bb-258f-4da0-ae34-2f78b4fb0372"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_LIMIT_REACHED", "message": "You can own up to 3 gyms.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:38.015Z", "requestId": "a6bd403a-e9bf-43d3-bc10-b2b8b98e6243"}
{"statusCode": 409, "error": "Conflict", "code": "PROFILE_NOT_COMPLETED", "message": "Finish setting up your profile first.", "path": "/api/v1/gyms", "timestamp": "2026-12-13T16:17:37.929Z", "requestId": "045613e8-a09a-47b0-accd-fe43f110884f"}
```

## GET /gyms/preview: Preview a gym by its code

- **Method and path:** `GET /api/v1/gyms/preview`
- **Access:** Any signed-in user.
- **What it does:** What a person sees before asking to join. It leaves out the gym id and location.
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
| `code` | string | Yes | none | 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. Any case; spaces and hyphens are ignored |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/preview?code=RW9CRC HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "name": "Iron Temple Gym",
  "description": "Strength and conditioning since 2015",
  "address": "12 Wright Town",
  "city": "Jabalpur",
  "state": "Madhya Pradesh",
  "logoUrl": null,
  "coverUrl": null,
  "photos": [],
  "isVerified": false,
  "memberCount": 0,
  "myRoles": [],
  "myRequest": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `name` | string | Gym name |
| `description` | string, or null | Description |
| `address` | string, or null | Address |
| `city` | string, or null | City |
| `state` | string, or null | State |
| `logoUrl` | string, or null | Logo URL |
| `coverUrl` | string, or null | Cover image URL |
| `isVerified` | boolean | Verified by CALFIT |
| `memberCount` | integer | Active members |
| `myRoles` | array of strings | Roles you already have here |
| `myRequest` | object, or null | Your membership as a member, if any |
| `myRequest.status` | string: PENDING, ACTIVE, INVITED, REJECTED or REMOVED | Its status |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | Not a 6-character gym code |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 404 Not Found | `GYM_NOT_FOUND` | No active gym has this code (suspended gyms are hidden) |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "code", "message": "Enter the 6-character gym code"}], "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:38.064Z", "requestId": "6809ff12-9c59-4069-a5f4-d2de9bd46aa9"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:35.384Z", "requestId": "4e5e6f3f-7b31-416d-b140-687fe347cb62"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:35.385Z", "requestId": "7dbed8ad-0d98-4a63-8b83-e64e6deb3bf8"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:35.387Z", "requestId": "290e0a02-48da-4ee9-bab5-b5a08e3056e8"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:35.390Z", "requestId": "b90fc6a7-e337-4ffc-9d6f-274c1a14ab2d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:35.394Z", "requestId": "4047cb16-34eb-4e2b-88e0-fffe3f14fadd"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:35.398Z", "requestId": "19865cc1-a77f-4992-9b82-056cd2a4885c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:35.401Z", "requestId": "e42cdfea-2e4a-4857-9ebf-4bbfc1b4352c"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/preview", "timestamp": "2026-12-13T16:17:38.071Z", "requestId": "892fde99-1633-4f17-8572-adb25375ead3"}
```

## POST /gyms/join: Ask to join a gym

- **Method and path:** `POST /api/v1/gyms/join`
- **Access:** Any signed-in user with a completed profile.
- **What it does:** The request waits for the owner, except in two cases that are approved at once: the owner joining their own gym, and a person the owner already invited or imported. After a rejection or removal the person waits 7 days. Declining WhatsApp does not block joining.
- **Database:** Creates the membership, or reuses the old row so its fee history stays. Updates the WhatsApp consent record. Writes `gym_member.join_requested` or `gym_member.joined` to the audit log. The owner gets no notification.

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
| `code` | string | Yes | none | 6-character gym code. Any case; spaces and hyphens are ignored |
| `whatsappConsent` | boolean | Yes | none | Agree to WhatsApp reminders from this gym |

Unknown fields are ignored.

**Example request (Waiting for the owner)**

```http
POST /api/v1/gyms/join HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "code": "rw9crc",
  "whatsappConsent": true
}
```

**Success response (Waiting for the owner):** `200 OK`

```json
{
  "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "gymName": "Iron Temple Gym",
  "status": "PENDING",
  "autoApproved": false
}
```

**Example request (An owner joining their own gym as a member: approved at once)**

```http
POST /api/v1/gyms/join HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "code": "TTE49A",
  "whatsappConsent": false
}
```

**Success response (An owner joining their own gym as a member: approved at once):** `200 OK`

```json
{
  "gymId": "90d5f7c0-62e4-49ab-ba85-d7d50247ffa1",
  "gymName": "Pulse Fitness",
  "status": "ACTIVE",
  "autoApproved": true
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `gymId` | string, UUID | Gym id |
| `gymName` | string | Gym name |
| `status` | string: PENDING or ACTIVE | Result |
| `autoApproved` | boolean | true when no approval was needed |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | whatsappConsent is missing, or the code is malformed |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 404 Not Found | `GYM_NOT_FOUND` | No active gym has this code (suspended gyms are hidden) |
| 409 Conflict | `PROFILE_NOT_COMPLETED` | The profile is not complete |
| 409 Conflict | `JOIN_REQUEST_PENDING` | A request is already waiting |
| 409 Conflict | `ALREADY_MEMBER` | Already an active member |
| 429 Too Many Requests | `JOIN_REQUEST_TOO_SOON` | Rejected or removed less than 7 days ago |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "whatsappConsent", "message": "Invalid input: expected boolean, received undefined"}], "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:38.075Z", "requestId": "2a8074aa-bb77-4154-8daa-d4f60f7b183d"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:35.403Z", "requestId": "47d1a840-fc64-475f-bd09-df7b27aa771e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:35.404Z", "requestId": "6ee1c222-41ab-4ebe-bd83-df7b7691292a"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:35.406Z", "requestId": "b230cb70-c739-41f4-994b-9b52c86ed07a"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:35.409Z", "requestId": "5c330dfc-df8b-485a-ac15-fa7a8328f0d3"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:35.413Z", "requestId": "61f77424-9aa7-41af-a53e-662b22e76a0d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:35.416Z", "requestId": "b065a72c-d2fd-441c-96ea-f9a29e65ed8d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:35.420Z", "requestId": "d15eee0a-51ea-471a-8f7e-39b1750ddc6b"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:45.610Z", "requestId": "94e4af94-05bc-4344-b2b8-3d74bc350b24"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:38.081Z", "requestId": "7c778873-4644-4ad5-80e1-94feb8b47fc6"}
{"statusCode": 409, "error": "Conflict", "code": "PROFILE_NOT_COMPLETED", "message": "Finish setting up your profile first.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:38.119Z", "requestId": "42614a1a-9702-4e41-878c-fe015d88cd8a"}
{"statusCode": 409, "error": "Conflict", "code": "JOIN_REQUEST_PENDING", "message": "Your request is waiting for the owner to respond.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:38.149Z", "requestId": "bc2e3765-df00-4d7d-bfe1-8b6b4a4edb93"}
{"statusCode": 409, "error": "Conflict", "code": "ALREADY_MEMBER", "message": "You are already a member of this gym.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:38.259Z", "requestId": "3458df91-5fed-4046-8cb2-b1571d26c5c1"}
{"statusCode": 429, "error": "Too Many Requests", "code": "JOIN_REQUEST_TOO_SOON", "message": "You can ask to join again on 2026-12-20.", "path": "/api/v1/gyms/join", "timestamp": "2026-12-13T16:17:38.248Z", "requestId": "ced945b9-78d9-463b-b7ff-7eb2b5052682"}
```

## GET /gyms/{gymId}: Gym details

- **Method and path:** `GET /api/v1/gyms/{gymId}`
- **Access:** Anyone active in the gym: member, trainer or owner.
- **What it does:** Owners also get the code, the number of pending requests and the subscription. Works in read-only and suspended gyms.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**: none

**Request body**: none

**Example request (As the owner)**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (As the owner):** `200 OK`

```json
{
  "id": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "name": "Iron Temple Gym",
  "description": "Strength and conditioning since 2015",
  "address": "12 Wright Town",
  "city": "Jabalpur",
  "state": "Madhya Pradesh",
  "pincode": "482002",
  "latitude": 23.1672,
  "longitude": 79.9336,
  "checkInRadiusM": 150,
  "timezone": "Asia/Kolkata",
  "timings": {
    "mon": [
      [
        "06:00",
        "10:00"
      ],
      [
        "17:00",
        "22:00"
      ]
    ],
    "sat": [
      [
        "07:00",
        "12:00"
      ]
    ]
  },
  "logoUrl": null,
  "coverUrl": null,
  "photos": [],
  "isVerified": false,
  "status": "ACTIVE",
  "createdAt": "2026-12-13T16:17:37.949Z",
  "myRole": "OWNER",
  "myRoles": [
    "OWNER"
  ],
  "code": "RW9CRC",
  "pendingJoinRequests": 0,
  "subscription": {
    "status": "TRIAL",
    "trialEndsAt": "2027-02-13T16:17:37.948Z",
    "trialDaysLeft": 62,
    "currentPeriodEnd": null,
    "graceEndsAt": null,
    "pricePerMonth": 499,
    "monthlyMessageLimit": 1000
  }
}
```

**Example request (As a member: no code, pendingJoinRequests or subscription)**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (As a member: no code, pendingJoinRequests or subscription):** `200 OK`

```json
{
  "id": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "name": "Iron Temple Gym",
  "description": "Strength and conditioning since 2015",
  "address": "12 Wright Town",
  "city": "Jabalpur",
  "state": "Madhya Pradesh",
  "pincode": "482002",
  "latitude": 23.1672,
  "longitude": 79.9336,
  "checkInRadiusM": 150,
  "timezone": "Asia/Kolkata",
  "timings": {
    "mon": [
      [
        "06:00",
        "10:00"
      ],
      [
        "17:00",
        "22:00"
      ]
    ],
    "sat": [
      [
        "07:00",
        "12:00"
      ]
    ]
  },
  "logoUrl": null,
  "coverUrl": null,
  "photos": [],
  "isVerified": false,
  "status": "ACTIVE",
  "createdAt": "2026-12-13T16:17:37.949Z",
  "myRole": "MEMBER",
  "myRoles": [
    "MEMBER"
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | Gym id |
| `name` | string | Gym name |
| `description` | string, or null | Description |
| `address` | string, or null | Street address |
| `city` | string, or null | City |
| `state` | string, or null | State |
| `pincode` | string, 6 digits, or null | Pincode |
| `latitude` | number | Latitude of the gym |
| `longitude` | number | Longitude of the gym |
| `checkInRadiusM` | integer | How far from the gym, in metres, a QR check-in is accepted |
| `timezone` | string: Asia/Kolkata | Time zone of the gym |
| `timings` | object, or null | Opening periods per day: keys `mon` to `sun`, each an array of `["HH:MM","HH:MM"]` pairs; null when never set |
| `logoUrl` | string, or null | Logo URL. No route sets it yet |
| `coverUrl` | string, or null | Cover image URL. No route sets it yet |
| `isVerified` | boolean | Verified by CALFIT. No route sets it yet |
| `status` | string: ACTIVE or SUSPENDED | Gym status |
| `createdAt` | string, ISO 8601 date-time in UTC | When the gym was created |
| `myRole` | string: OWNER, TRAINER or MEMBER | Your highest active role here |
| `myRoles` | array of strings | All your active roles here |
| `code` | string, 6 characters | Owner only. The join code |
| `pendingJoinRequests` | integer | Owner only. Requests waiting for a decision |
| `subscription` | object, or null | Owner only |
| `subscription.status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | A trial whose end has passed shows READ_ONLY at once |
| `subscription.trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `subscription.trialDaysLeft` | integer, or null | Days left, rounded up; null when not on trial |
| `subscription.currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |
| `subscription.graceEndsAt` | string, ISO 8601 date-time in UTC, or null | End of the grace period |
| `subscription.pricePerMonth` | number | Rupees per month (499) |
| `subscription.monthlyMessageLimit` | integer | WhatsApp messages per month (1000) |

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
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.422Z", "requestId": "83f0a3c4-5c95-425f-ac36-3d76724f643e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.423Z", "requestId": "ecd45af8-a1c1-4a51-8d8d-94a1d87017ce"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.425Z", "requestId": "830ad40c-dec3-459c-ab8c-02e311a6ea3c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.428Z", "requestId": "b792aa20-33bd-468f-818d-c41df5bd6e0f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.432Z", "requestId": "154344e4-27a9-4f5a-bebf-2e931ca72d7b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.435Z", "requestId": "7de66260-b91f-4ec6-ac97-f8cf54ef17ef"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.439Z", "requestId": "e152f1bb-f36d-4a36-8334-d653cf102999"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1", "timestamp": "2026-12-13T16:17:46.123Z", "requestId": "c14ba1d7-49f3-489c-8af6-e304f6785e38"}
```

## PATCH /gyms/{gymId}: Edit the gym

- **Method and path:** `PATCH /api/v1/gyms/{gymId}`
- **Access:** Owner of the gym.
- **What it does:** Send only the fields to change. The code, status and subscription cannot be changed here. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Updates the gym and writes `gym.updated` with the changed field names.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `name` | string | No | none | 2 to 80 characters; one line |
| `description` | string | No | null | At most 500 characters; line breaks allowed; `""` clears it |
| `address` | string | No | null | At most 200 characters; `""` clears it |
| `city` | string | No | none | 2 to 60 characters; one line |
| `state` | string | No | null | At most 60 characters; `""` clears it |
| `pincode` | string | No | null | Exactly 6 digits; `""` clears it |
| `latitude` | number | No | none | -90 to 90. Latitude 0 with longitude 0 is refused. Send it together with longitude |
| `longitude` | number | No | none | -180 to 180. Send it together with latitude |
| `checkInRadiusM` | integer | No | none | 50 to 500 |
| `timings` | object | No | null | Only the keys `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`. `{}` clears the schedule |
| `timings.mon to timings.sun` | array of `["HH:MM","HH:MM"]` pairs | No | none | 24-hour times; at most 4 periods per day; each must end after it starts; periods may not overlap |

Unknown fields are refused. At least one field is required.

**Example request**

```http
PATCH /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "checkInRadiusM": 200,
  "timings": {
    "mon": [
      [
        "06:00",
        "10:00"
      ],
      [
        "17:00",
        "22:00"
      ]
    ],
    "sat": [
      [
        "07:00",
        "12:00"
      ]
    ],
    "sun": []
  }
}
```

**Success response:** `200 OK`

```json
{
  "id": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "name": "Iron Temple Gym",
  "description": "Strength and conditioning since 2015",
  "address": "12 Wright Town",
  "city": "Jabalpur",
  "state": "Madhya Pradesh",
  "pincode": "482002",
  "latitude": 23.1672,
  "longitude": 79.9336,
  "checkInRadiusM": 200,
  "timezone": "Asia/Kolkata",
  "timings": {
    "mon": [
      [
        "06:00",
        "10:00"
      ],
      [
        "17:00",
        "22:00"
      ]
    ],
    "sat": [
      [
        "07:00",
        "12:00"
      ]
    ],
    "sun": []
  },
  "logoUrl": null,
  "coverUrl": null,
  "photos": [],
  "isVerified": false,
  "status": "ACTIVE",
  "createdAt": "2026-12-13T16:17:37.949Z",
  "myRole": "OWNER",
  "myRoles": [
    "OWNER"
  ],
  "code": "RW9CRC",
  "pendingJoinRequests": 0,
  "subscription": {
    "status": "TRIAL",
    "trialEndsAt": "2027-02-13T16:17:37.948Z",
    "trialDaysLeft": 62,
    "currentPeriodEnd": null,
    "graceEndsAt": null,
    "pricePerMonth": 499,
    "monthlyMessageLimit": 1000
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | Gym id |
| `name` | string | Gym name |
| `description` | string, or null | Description |
| `address` | string, or null | Street address |
| `city` | string, or null | City |
| `state` | string, or null | State |
| `pincode` | string, 6 digits, or null | Pincode |
| `latitude` | number | Latitude of the gym |
| `longitude` | number | Longitude of the gym |
| `checkInRadiusM` | integer | How far from the gym, in metres, a QR check-in is accepted |
| `timezone` | string: Asia/Kolkata | Time zone of the gym |
| `timings` | object, or null | Opening periods per day: keys `mon` to `sun`, each an array of `["HH:MM","HH:MM"]` pairs; null when never set |
| `logoUrl` | string, or null | Logo URL. No route sets it yet |
| `coverUrl` | string, or null | Cover image URL. No route sets it yet |
| `isVerified` | boolean | Verified by CALFIT. No route sets it yet |
| `status` | string: ACTIVE or SUSPENDED | Gym status |
| `createdAt` | string, ISO 8601 date-time in UTC | When the gym was created |
| `myRole` | string: OWNER, TRAINER or MEMBER | Your highest active role here |
| `myRoles` | array of strings | All your active roles here |
| `code` | string, 6 characters | Owner only. The join code |
| `pendingJoinRequests` | integer | Owner only. Requests waiting for a decision |
| `subscription` | object, or null | Owner only |
| `subscription.status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | A trial whose end has passed shows READ_ONLY at once |
| `subscription.trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `subscription.trialDaysLeft` | integer, or null | Days left, rounded up; null when not on trial |
| `subscription.currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |
| `subscription.graceEndsAt` | string, ISO 8601 date-time in UTC, or null | End of the grace period |
| `subscription.pricePerMonth` | number | Rupees per month (499) |
| `subscription.monthlyMessageLimit` | integer | WhatsApp messages per month (1000) |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | An unknown field, an empty body, latitude without longitude, or a rule is broken |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"message": "Unrecognized key: \"status\""}, {"field": "latitude", "message": "Send latitude and longitude together"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9", "timestamp": "2026-12-13T16:17:38.387Z", "requestId": "c91b9929-5b48-4154-ac27-28aacd37eeb5"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.440Z", "requestId": "05eb5d68-dcbf-4f3c-b450-a69cb0a79bbb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.441Z", "requestId": "aae50a58-4cc8-4c13-aae2-9847c201d70f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.443Z", "requestId": "6d5f3003-fd48-4c13-b78f-0395a24f834f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.446Z", "requestId": "8d2ec41d-4bf5-44f8-9713-376c271e8deb"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.450Z", "requestId": "0b528559-b612-41d1-a576-ef5fe0f44f55"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.454Z", "requestId": "804cc59b-73ed-41e7-8112-e0c1b55eda06"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:35.458Z", "requestId": "60859f85-a831-46c2-ae19-8fddf15d6326"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1", "timestamp": "2026-12-13T16:17:46.228Z", "requestId": "33dffcaf-f4ef-44dc-92eb-cbdbd1cd3fa2"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94", "timestamp": "2026-12-13T16:17:46.281Z", "requestId": "d2aae046-b86e-46fb-9f89-95ef7aa78d6e"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275", "timestamp": "2026-12-13T16:17:46.291Z", "requestId": "4b22230e-2345-46cf-a3d8-3bc89aaebfb3"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1", "timestamp": "2026-12-13T16:17:46.217Z", "requestId": "132809bb-2c0c-443c-b916-7dd63739d6b3"}
```

## GET /gyms/{gymId}/join-requests: List join requests

- **Method and path:** `GET /api/v1/gyms/{gymId}/join-requests`
- **Access:** Owner of the gym.
- **What it does:** Requests waiting for a decision, oldest first. Phone numbers stay masked until approval. Works in read-only and suspended gyms.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/join-requests?limit=1 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
      "requestedAt": "2026-12-13T16:17:38.131Z",
      "whatsappConsent": true,
      "user": {
        "id": "3f6433e4-16fa-474b-827c-880bfb4d102b",
        "name": "Rohan Verma",
        "username": "rohan.verma",
        "avatarUrl": null,
        "phoneMasked": "+91******3211"
      }
    }
  ],
  "nextCursor": "1863af0b-5c0c-4539-91d1-42160769ef85"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].memberId` | string, UUID | Use it to approve or reject |
| `items[].requestedAt` | string, ISO 8601 date-time in UTC | When the membership row was created |
| `items[].whatsappConsent` | boolean | The answer given |
| `items[].user` | object | Who asked |
| `items[].user.id` | string, UUID | User id |
| `items[].user.name` | string, or null | Name |
| `items[].user.username` | string, or null | Username |
| `items[].user.avatarUrl` | string, or null | Avatar URL |
| `items[].user.phoneMasked` | string | Masked number |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | limit or cursor breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "limit", "message": "Too small: expected number to be >=1"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/join-requests", "timestamp": "2026-12-13T16:17:38.182Z", "requestId": "ba7264ec-5e4d-4299-ae07-6b4ecbdeba57"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests", "timestamp": "2026-12-13T16:17:35.459Z", "requestId": "45e7d8c2-c747-4bdb-a052-0d811d37ec7c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests", "timestamp": "2026-12-13T16:17:35.460Z", "requestId": "69430e8c-7174-457c-aa45-48ef51cfc6d9"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests", "timestamp": "2026-12-13T16:17:35.462Z", "requestId": "5147ca02-523a-41be-ae0e-b3a95f6f1db6"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests", "timestamp": "2026-12-13T16:17:35.466Z", "requestId": "a4c66e5e-c8ff-45d9-8576-a1bbdd77b46d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests", "timestamp": "2026-12-13T16:17:35.469Z", "requestId": "3ad9e88c-e243-4d6c-a336-559e9b2d681d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests", "timestamp": "2026-12-13T16:17:35.473Z", "requestId": "da707e85-4815-4be9-a10d-db49cc14981b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests", "timestamp": "2026-12-13T16:17:35.476Z", "requestId": "5800cbdc-1bc2-4e82-9f83-c7f2ad2a3712"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/join-requests", "timestamp": "2026-12-13T16:17:46.319Z", "requestId": "7749c14c-1e63-45bc-9a61-18ec795e0c92"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/join-requests", "timestamp": "2026-12-13T16:17:46.307Z", "requestId": "89c16494-f831-4fd1-8838-4af82e18c1c3"}
```

## POST /gyms/{gymId}/join-requests/{memberId}/approve: Approve a join request

- **Method and path:** `POST /api/v1/gyms/{gymId}/join-requests/{memberId}/approve`
- **Access:** Owner of the gym.
- **What it does:** The person becomes an active member. No request body. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Sets the membership ACTIVE, writes `gym_member.approved`, and sends the person a JOIN_APPROVED notification (stored, then pushed).

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `memberId` | string, UUID | Yes | Membership id (`memberId`), not a user id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/join-requests/1863af0b-5c0c-4539-91d1-42160769ef85/approve HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
  "status": "ACTIVE"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `memberId` | string, UUID | Membership id |
| `status` | string: ACTIVE | New status |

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
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `JOIN_REQUEST_NOT_FOUND` | No pending request has this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/approve", "timestamp": "2026-12-13T16:17:35.478Z", "requestId": "48242061-5c0c-48ab-bffd-8d6fd1935afb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/approve", "timestamp": "2026-12-13T16:17:35.479Z", "requestId": "b054c6bf-23a0-4513-b1df-d682d0781baa"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/approve", "timestamp": "2026-12-13T16:17:35.481Z", "requestId": "762fb977-e7ac-4eb9-892c-41c19af1ba87"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/approve", "timestamp": "2026-12-13T16:17:35.485Z", "requestId": "bd7afbb0-2724-43ef-8957-0457c7641a54"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/approve", "timestamp": "2026-12-13T16:17:35.488Z", "requestId": "17bb7111-d2a0-47ef-b353-28d587694281"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/approve", "timestamp": "2026-12-13T16:17:35.492Z", "requestId": "5e7c646c-0e45-4101-8f3d-3e626aa358d8"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/approve", "timestamp": "2026-12-13T16:17:35.496Z", "requestId": "627ebae7-619f-4718-b275-37106efbb87f"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/join-requests/00000000-0000-4000-8000-000000000000/approve", "timestamp": "2026-12-13T16:17:46.392Z", "requestId": "1cd19150-262c-453b-a9df-fb18816b1bf2"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/join-requests/00000000-0000-4000-8000-000000000000/approve", "timestamp": "2026-12-13T16:17:46.426Z", "requestId": "47456d1e-59b3-451c-bf53-7c2e0bcad74c"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/join-requests/00000000-0000-4000-8000-000000000000/approve", "timestamp": "2026-12-13T16:17:46.435Z", "requestId": "7d609386-7f3c-4c40-bc11-0a4fb3f97f7a"}
{"statusCode": 404, "error": "Not Found", "code": "JOIN_REQUEST_NOT_FOUND", "message": "Join request not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/join-requests/1863af0b-5c0c-4539-91d1-42160769ef85/approve", "timestamp": "2026-12-13T16:17:38.221Z", "requestId": "2cf83cbf-7d1c-40f8-813d-6114f8e4e2ca"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/join-requests/00000000-0000-4000-8000-000000000000/approve", "timestamp": "2026-12-13T16:17:46.382Z", "requestId": "83da5330-460a-4b8e-acb3-10da2351d9e9"}
```

## POST /gyms/{gymId}/join-requests/{memberId}/reject: Reject a join request

- **Method and path:** `POST /api/v1/gyms/{gymId}/join-requests/{memberId}/reject`
- **Access:** Owner of the gym.
- **What it does:** The person can ask again after 7 days. No request body. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Sets the membership REJECTED and writes `gym_member.rejected`. The person gets no notification.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `memberId` | string, UUID | Yes | Membership id (`memberId`), not a user id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/join-requests/e510d9e7-1b6b-4bd6-a77a-ccd4275579ed/reject HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "memberId": "e510d9e7-1b6b-4bd6-a77a-ccd4275579ed",
  "status": "REJECTED"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `memberId` | string, UUID | Membership id |
| `status` | string: REJECTED | New status |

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
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `JOIN_REQUEST_NOT_FOUND` | No pending request has this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/reject", "timestamp": "2026-12-13T16:17:35.497Z", "requestId": "9dc31b7c-8d65-4878-b0a7-72b8064d0838"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/reject", "timestamp": "2026-12-13T16:17:35.498Z", "requestId": "b1bed750-c8ab-45ca-945d-f287b193a104"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/reject", "timestamp": "2026-12-13T16:17:35.500Z", "requestId": "3c345d99-05e7-45cb-ba67-8ebb6d324a91"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/reject", "timestamp": "2026-12-13T16:17:35.504Z", "requestId": "0014523c-55fc-42e6-ad36-82de017f7c14"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/reject", "timestamp": "2026-12-13T16:17:35.507Z", "requestId": "992ad5a7-f81f-4825-9d6d-8bc1988eaa93"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/reject", "timestamp": "2026-12-13T16:17:35.511Z", "requestId": "e7fb1ee9-b867-45ed-bb7d-509c5b5e7f25"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/join-requests/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/reject", "timestamp": "2026-12-13T16:17:35.514Z", "requestId": "57f8560f-99fe-440c-a82d-a2bad3a55d7f"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/join-requests/00000000-0000-4000-8000-000000000000/reject", "timestamp": "2026-12-13T16:17:46.454Z", "requestId": "7bf3efb2-8772-41da-aaa4-31f163c2c091"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/join-requests/00000000-0000-4000-8000-000000000000/reject", "timestamp": "2026-12-13T16:17:46.485Z", "requestId": "48661bf5-c904-4526-9a1c-1b5ec14d947d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/join-requests/00000000-0000-4000-8000-000000000000/reject", "timestamp": "2026-12-13T16:17:46.507Z", "requestId": "1fbbf541-53f2-4402-a091-0e86d577f4b4"}
{"statusCode": 404, "error": "Not Found", "code": "JOIN_REQUEST_NOT_FOUND", "message": "Join request not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/join-requests/e510d9e7-1b6b-4bd6-a77a-ccd4275579ed/reject", "timestamp": "2026-12-13T16:17:38.239Z", "requestId": "a979c3b8-1aa8-416c-a70e-cfb305024977"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/join-requests/00000000-0000-4000-8000-000000000000/reject", "timestamp": "2026-12-13T16:17:46.445Z", "requestId": "6f4b5d9b-da56-4973-bc3f-f84df2e32e1b"}
```

## GET /gyms/{gymId}/dashboard: Dashboard: today and this month

- **Method and path:** `GET /api/v1/gyms/{gymId}/dashboard`
- **Access:** Owner of the gym.
- **What it does:** All figures for the owner's home screen. Days and months are IST. Works in read-only and suspended gyms.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/dashboard HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "date": "2026-12-13",
  "month": "2026-12",
  "members": {
    "active": 4,
    "invited": 4,
    "pendingRequests": 0,
    "joinedThisMonth": 3,
    "leftThisMonth": 2
  },
  "attendance": {
    "today": 2,
    "last7Days": [
      {
        "date": "2026-12-07",
        "count": 1
      },
      {
        "date": "2026-12-08",
        "count": 1
      },
      {
        "date": "2026-12-09",
        "count": 1
      },
      {
        "date": "2026-12-10",
        "count": 0
      },
      {
        "date": "2026-12-11",
        "count": 1
      },
      {
        "date": "2026-12-12",
        "count": 1
      },
      {
        "date": "2026-12-13",
        "count": 2
      }
    ],
    "dailyAverage30": 0.3
  },
  "quietMembers": {
    "days": 7,
    "count": 1
  },
  "fees": {
    "collectedThisMonth": 1800,
    "overdue": {
      "count": 1,
      "outstanding": 600
    },
    "dueNext7Days": {
      "count": 2,
      "amount": 2400
    }
  },
  "team": {
    "activeTrainers": 1,
    "activePlans": 1
  },
  "subscription": {
    "status": "TRIAL",
    "trialEndsAt": "2027-02-13T16:17:37.948Z",
    "currentPeriodEnd": null,
    "graceEndsAt": null
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `gymId` | string, UUID | Gym id |
| `date` | string, YYYY-MM-DD (IST calendar day) | Today |
| `month` | string, YYYY-MM | This month |
| `members` | object | Counts of the MEMBER role |
| `members.active` | integer | Active |
| `members.invited` | integer | Invited |
| `members.pendingRequests` | integer | Waiting for approval |
| `members.joinedThisMonth` | integer | Joined this month, including people who left since |
| `members.leftThisMonth` | integer | Removed this month |
| `attendance` | object | Valid check-ins at this gym |
| `attendance.today` | integer | Today |
| `attendance.last7Days` | array of objects | 7 entries, oldest first, ending today |
| `attendance.last7Days[].date` | string, YYYY-MM-DD (IST calendar day) | Day |
| `attendance.last7Days[].count` | integer | Check-ins |
| `attendance.dailyAverage30` | number | Average per day over the last 30 days, 1 decimal |
| `quietMembers` | object | Members who stopped coming |
| `quietMembers.days` | integer: 7 | Threshold in days |
| `quietMembers.count` | integer | How many |
| `fees` | object | Money in rupees. Includes members who left |
| `fees.collectedThisMonth` | number | Payments this month minus reversals |
| `fees.overdue` | object | Unpaid fees due before today |
| `fees.overdue.count` | integer | How many |
| `fees.overdue.outstanding` | number | Rupees owed |
| `fees.dueNext7Days` | object | Unpaid fees due from today to today + 6 |
| `fees.dueNext7Days.count` | integer | How many |
| `fees.dueNext7Days.amount` | number | Rupees owed |
| `team` | object | Team |
| `team.activeTrainers` | integer | Active trainers |
| `team.activePlans` | integer | Active workout and diet plans sent to members |
| `subscription` | object, or null | The gym's CALFIT subscription |
| `subscription.status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | Effective status |
| `subscription.trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `subscription.currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |
| `subscription.graceEndsAt` | string, ISO 8601 date-time in UTC, or null | End of the grace period |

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
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard", "timestamp": "2026-12-13T16:17:36.541Z", "requestId": "b737fc95-5f55-432a-9866-c43d4ccd4943"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard", "timestamp": "2026-12-13T16:17:36.542Z", "requestId": "a2b65d8c-e9ab-4caf-a5ac-0d09ae2af2cb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard", "timestamp": "2026-12-13T16:17:36.544Z", "requestId": "717e39e9-9e6f-47f7-b513-f9b0d383f080"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard", "timestamp": "2026-12-13T16:17:36.547Z", "requestId": "ad60d2e0-f10e-49e7-8644-8f26acde4b9b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard", "timestamp": "2026-12-13T16:17:36.551Z", "requestId": "f8db1882-ce14-47fb-a1b4-a0f124b9b4b7"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard", "timestamp": "2026-12-13T16:17:36.554Z", "requestId": "ad1fa004-be39-4385-ab2d-359ead023b94"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard", "timestamp": "2026-12-13T16:17:36.558Z", "requestId": "19242884-a72e-499c-bf5c-ced19a1c5746"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/dashboard", "timestamp": "2026-12-13T16:17:48.732Z", "requestId": "543447e7-c2c1-4236-9688-6718ad706478"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/dashboard", "timestamp": "2026-12-13T16:17:48.727Z", "requestId": "62783178-1838-4242-9c39-63a28ccb1046"}
```

## GET /gyms/{gymId}/dashboard/quiet-members: Dashboard: quiet members

- **Method and path:** `GET /api/v1/gyms/{gymId}/dashboard/quiet-members`
- **Access:** Owner of the gym.
- **What it does:** Active members whose last valid check-in at this gym is at least `days` days ago. If they never checked in here, the join date counts. Holidays are not skipped. Longest quiet first. Works in read-only and suspended gyms.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `days` | integer | No | 7 | `7`, `14` or `30` |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, opaque | No | none | At most 400 characters. `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/dashboard/quiet-members?days=14 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "days": 14,
  "items": [
    {
      "memberId": "bcae4f26-520b-49c6-b875-f4a9fe653321",
      "userId": null,
      "name": "Farhan Ali",
      "username": null,
      "avatarUrl": null,
      "phone": "+919876543240",
      "lastCheckInDate": null,
      "joinedOn": "2026-11-08",
      "daysSince": 35
    }
  ],
  "nextCursor": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `days` | integer: 7, 14 or 30 | Threshold used |
| `items` | array of objects | The page |
| `items[].memberId` | string, UUID | Membership id |
| `items[].userId` | string, UUID, or null | Account id |
| `items[].name` | string, or null | Name |
| `items[].username` | string, or null | Username |
| `items[].avatarUrl` | string, or null | Avatar URL |
| `items[].phone` | string, E.164, or null | Full number, so the owner can call |
| `items[].lastCheckInDate` | string, YYYY-MM-DD (IST calendar day), or null | Last valid check-in at this gym |
| `items[].joinedOn` | string, YYYY-MM-DD (IST calendar day), or null | Join date |
| `items[].daysSince` | integer, or null | Days quiet; null when there is neither a check-in nor a join date. Those come first |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | days is not 7, 14 or 30, or limit or cursor breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "days", "message": "days must be one of 7, 14, 30"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:44.334Z", "requestId": "2f245107-db81-4de2-907f-d56e24d6d9e7"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:36.559Z", "requestId": "0a8887eb-058a-47fc-b0be-821fab0dc8bd"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:36.560Z", "requestId": "237b2245-b38d-4b09-8723-461b005576b0"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:36.562Z", "requestId": "bb3aeabe-8dfb-4a9f-927b-693f7a051a8d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:36.565Z", "requestId": "169c2073-5b27-4d19-a6c8-40c18dbfeb10"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:36.568Z", "requestId": "ed2a7d38-3660-4912-8a76-9369dd62efbe"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:36.572Z", "requestId": "e05b556b-9100-41da-8735-a11ba2330489"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:36.575Z", "requestId": "c62047c4-bc6f-4cd0-ae92-35e06f752d6b"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:48.804Z", "requestId": "d21f970c-4778-465e-9ba2-67156b098aac"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/dashboard/quiet-members", "timestamp": "2026-12-13T16:17:48.798Z", "requestId": "4bc7f8d0-92d8-4cd3-9e74-ef64a2bb24f5"}
```

## GET /gyms/{gymId}/dashboard/trends: Dashboard: monthly trends

- **Method and path:** `GET /api/v1/gyms/{gymId}/dashboard/trends`
- **Access:** Owner of the gym.
- **What it does:** Joined, left and collected per IST month, oldest first, ending with this month. Works in read-only and suspended gyms.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `months` | integer | No | 6 | `6` or `12` |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/dashboard/trends?months=6 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "months": [
    {
      "month": "2026-07",
      "joined": 0,
      "left": 0,
      "collected": 0
    },
    {
      "month": "2026-08",
      "joined": 0,
      "left": 0,
      "collected": 0
    },
    {
      "month": "2026-09",
      "joined": 0,
      "left": 0,
      "collected": 0
    },
    {
      "month": "2026-10",
      "joined": 0,
      "left": 0,
      "collected": 0
    },
    {
      "month": "2026-11",
      "joined": 2,
      "left": 0,
      "collected": 0
    },
    {
      "month": "2026-12",
      "joined": 3,
      "left": 2,
      "collected": 1800
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `months` | array of objects | One entry per month |
| `months[].month` | string, YYYY-MM | Month |
| `months[].joined` | integer | Members who joined |
| `months[].left` | integer | Members removed |
| `months[].collected` | number | Rupees collected, minus reversals |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | months is not 6 or 12 |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "months", "message": "months must be one of 6, 12"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/dashboard/trends", "timestamp": "2026-12-13T16:17:44.347Z", "requestId": "7796138d-4ed9-417b-af0e-084820266f8d"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/trends", "timestamp": "2026-12-13T16:17:36.577Z", "requestId": "c7ff4bdc-f1e6-441d-be69-dfd704d7cfe4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/trends", "timestamp": "2026-12-13T16:17:36.578Z", "requestId": "31d9d4e9-f0fe-436b-9be4-b69a80b5224f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/trends", "timestamp": "2026-12-13T16:17:36.580Z", "requestId": "9481f926-531b-41b2-a3c6-78fadb99ca91"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/trends", "timestamp": "2026-12-13T16:17:36.583Z", "requestId": "8340a8dd-3e76-4b8d-9768-4c62fa96cad9"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/trends", "timestamp": "2026-12-13T16:17:36.586Z", "requestId": "3f9e28f8-73d7-45de-a945-8262b910f90c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/trends", "timestamp": "2026-12-13T16:17:36.590Z", "requestId": "d6cd0316-c940-44af-b3ba-83d29f6ce07d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/dashboard/trends", "timestamp": "2026-12-13T16:17:36.593Z", "requestId": "a88a8576-da4f-4aea-aabb-a5dd26c7bbf3"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/dashboard/trends", "timestamp": "2026-12-13T16:17:48.846Z", "requestId": "6af51e79-a087-4ca7-939f-ded2d3746f4d"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/dashboard/trends", "timestamp": "2026-12-13T16:17:48.840Z", "requestId": "7410d0a5-ceec-4de2-8d39-c1788e59f86b"}
```

## POST /gyms/{gymId}/photos: Add a gym photo (owner)

- **Method and path:** `POST /api/v1/gyms/{gymId}/photos`
- **Access:** Owners of the gym. Refused when the gym is read-only or suspended.
- **What it does:** First get permission with `POST /users/me/uploads` and `{ "purpose": "GYM" }`, upload the photo to Cloudinary, then send Cloudinary's answer here. A gym has up to 8 photos; the first is the cover. Members see them in `GET /gyms/{gymId}`, and people see them in `GET /gyms/preview` before they join. Returns all photos of the gym.
- **Database:** Writes a gym photo and an audit entry; marks the upload as used.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `application/json` |

**Request body**

| Field | Type | Required | Notes |
|---|---|---|---|
| `publicId` | string | Yes | From Cloudinary's answer (`public_id`) |
| `version` | integer | Yes | From Cloudinary's answer |
| `signature` | string | Yes | From Cloudinary's answer; proves the photo arrived |
| `width`, `height` | integer | Yes | From Cloudinary's answer |

**Example request**

```http
POST /api/v1/gyms/{gymId}/photos HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "publicId": "calfit/gyms/6f1c2a8e-2b3d-4e5f-8a9b-0c1d2e3f4a5b",
  "version": 1766361600,
  "signature": "<signature from Cloudinary>",
  "width": 1600,
  "height": 1200
}
```

**Success response (Photo added) †:** `201 Created`

```json
{
  "items": [
    {
      "photoId": "0b6f3c1e-5d1a-4c55-9f43-3f6b1f2a9c10",
      "url": "https://res.cloudinary.com/<cloud>/image/upload/c_limit,w_1280,f_auto,q_auto/v1766361600/calfit/gyms/6f1c2a8e-2b3d-4e5f-8a9b-0c1d2e3f4a5b",
      "width": 1600,
      "height": 1200
    }
  ]
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 403 | `GYM_FORBIDDEN` | Not an owner of this gym |
| 403 | `GYM_READ_ONLY`, `GYM_SUSPENDED` | The gym cannot be changed |
| 409 | `TOO_MANY_GYM_PHOTOS` | The gym has 8 photos already |
| 409 | `PHOTO_NOT_USABLE` | Not uploaded by this person for GYM, already used, or older than 20 hours |

## DELETE /gyms/{gymId}/photos/{photoId}: Remove a gym photo (owner)

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/photos/{photoId}`
- **Access:** Owners of the gym. Refused when the gym is read-only or suspended.
- **What it does:** Removes the photo; it is deleted from Cloudinary shortly after. Returns the photos left.
- **Database:** Deletes the gym photo, marks the upload for deletion, writes an audit entry.

**Request body**: none

**Success response (Photo removed) †:** `200 OK`

```json
{
  "items": []
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 403 | `GYM_FORBIDDEN` | Not an owner of this gym |
| 404 | `GYM_PHOTO_NOT_FOUND` | No such photo in this gym |
