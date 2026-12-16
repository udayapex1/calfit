# Member roster and CSV imports

The member list, invitations, WhatsApp consent and CSV imports. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`GET /gyms/{gymId}/members`](#get-gymsgymidmembers-list-members) | List members | Owner of the gym |
| [`POST /gyms/{gymId}/members`](#post-gymsgymidmembers-add-a-member) | Add a member | Owner of the gym |
| [`GET /gyms/{gymId}/members/summary`](#get-gymsgymidmemberssummary-count-members-by-status) | Count members by status | Owner of the gym |
| [`GET /gyms/{gymId}/members/{memberId}`](#get-gymsgymidmembersmemberid-one-member) | One member | Owner of the gym |
| [`DELETE /gyms/{gymId}/members/{memberId}`](#delete-gymsgymidmembersmemberid-remove-a-member) | Remove a member | Owner of the gym |
| [`PUT /gyms/{gymId}/membership/whatsapp-consent`](#put-gymsgymidmembershipwhatsapp-consent-change-my-whatsapp-consent) | Change my WhatsApp consent | Active member of the gym (the MEMBER role) |
| [`POST /gyms/{gymId}/membership/accept`](#post-gymsgymidmembershipaccept-accept-an-invitation) | Accept an invitation | The invited person |
| [`GET /gyms/{gymId}/member-imports/template`](#get-gymsgymidmember-importstemplate-download-the-csv-template) | Download the CSV template | Owner of the gym |
| [`POST /gyms/{gymId}/member-imports/preview`](#post-gymsgymidmember-importspreview-check-a-csv-file) | Check a CSV file | Owner of the gym |
| [`POST /gyms/{gymId}/member-imports`](#post-gymsgymidmember-imports-import-a-csv-file) | Import a CSV file | Owner of the gym |
| [`GET /gyms/{gymId}/member-imports`](#get-gymsgymidmember-imports-list-imports) | List imports | Owner of the gym |
| [`GET /gyms/{gymId}/member-imports/{importId}`](#get-gymsgymidmember-importsimportid-one-import-with-its-rows) | One import with its rows | Owner of the gym |

## CSV row error codes

These appear in `rows[].errors[].code` of a preview or an import. The file itself can still be fine. The file format is described in [10-engine-specifications.md](10-engine-specifications.md#csv-member-import).

| Code | Field | Outcome | Meaning |
|---|---|---|---|
| `COLUMN_COUNT` | null | INVALID | The row has more values than the header has columns |
| `NAME_REQUIRED` | name | INVALID | The name is empty |
| `INVALID_NAME` | name | INVALID | The name breaks the 2 to 60 character rule |
| `PHONE_REQUIRED` | phone | INVALID | The phone number is empty |
| `INVALID_PHONE` | phone | INVALID | Not an Indian mobile number |
| `PLAN_NOT_FOUND` | plan | INVALID | No fee plan has this name |
| `PLAN_INACTIVE` | plan | INVALID | The fee plan is not active |
| `PLAN_REQUIRED` | startDate or dueDate | INVALID | A date was given without a plan |
| `START_DATE_REQUIRED` | startDate | INVALID | A plan was given without a start date |
| `INVALID_DATE` | startDate or dueDate | INVALID | Not an accepted date format or not a real date |
| `START_DATE_OUT_OF_RANGE` | startDate | INVALID | More than 90 days ago or more than 365 days ahead |
| `DUE_DATE_OUT_OF_RANGE` | dueDate | INVALID | More than 30 days before the start, or after the last day of the period |
| `MEMBER_EXISTS` | null | INVALID | The number is already in the member list |
| `FEE_PERIOD_OVERLAP` | null | INVALID | A returning member already has a fee for part of this period |
| `DUPLICATE_IN_FILE` | null | DUPLICATE | An earlier valid row has the same number |
| `MEMBER_NOT_BILLABLE` | null | FAILED | The membership changed during the import and can no longer get a fee |
| `ROW_REJECTED` | null | INVALID or FAILED | Another business rule refused the row |
| `INTERNAL_ERROR` | null | FAILED | A server error stopped the import at this row |
| `NOT_PROCESSED` | null | FAILED | The import stopped at an earlier row |

`MEMBER_EXISTS`, `FEE_PERIOD_OVERLAP`, `PLAN_NOT_FOUND` and `PLAN_INACTIVE` can also come with the outcome FAILED, when the data changed between the check and the write.

## GET /gyms/{gymId}/members: List members

- **Method and path:** `GET /api/v1/gyms/{gymId}/members`
- **Access:** Owner of the gym.
- **What it does:** Shows ACTIVE and INVITED members unless `status` says otherwise. The search covers name, username and, for visible numbers, 3 or more digits of the phone. Works in read-only and suspended gyms.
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
| `status` | string | No | ACTIVE and INVITED | `ACTIVE`, `INVITED`, `PENDING` or `REMOVED`; any case |
| `q` | string | No | none | At most 60 characters |
| `sort` | string | No | `name` | `name` or `joinDate` |
| `order` | string | No | `asc` for name, `desc` for joinDate | `asc` or `desc`. People without a value always come last |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, opaque | No | none | At most 400 characters. `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members?status=INVITED&limit=1&sort=name&order=asc HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "memberId": "e2a7b4bf-2ffe-44d5-8d2f-c0340ad2b20a",
      "userId": null,
      "status": "INVITED",
      "registered": false,
      "name": "Dev Patel",
      "username": null,
      "avatarUrl": null,
      "phone": "+919876543216",
      "phoneMasked": "+91******3216",
      "joinedAt": null,
      "addedAt": "2026-12-13T16:17:39.112Z",
      "whatsappConsent": false
    }
  ],
  "nextCursor": "eyJzIjoibmFtZTphc2MiLCJnIjowLCJ2IjoiZGV2IHBhdGVsIiwiaSI6ImUyYTdiNGJmLTJmZmUtNDRkNS04ZDJmLWMwMzQwYWQyYjIwYSJ9"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].memberId` | string, UUID | Membership id. Use it in `/members/{memberId}` routes |
| `items[].userId` | string, UUID, or null | Account id; null until the person signs in |
| `items[].status` | string: ACTIVE, INVITED, PENDING or REMOVED | Membership status. The detail route can also show REJECTED |
| `items[].registered` | boolean | true when linked to a CALFIT account |
| `items[].name` | string, or null | Account name, or the name the owner typed |
| `items[].username` | string, or null | Username |
| `items[].avatarUrl` | string, or null | Avatar URL. No route sets it yet |
| `items[].phone` | string, E.164, or null | Full number for ACTIVE and INVITED people; null for the others |
| `items[].phoneMasked` | string, or null | Masked number, for example +91******3211 |
| `items[].joinedAt` | string, ISO 8601 date-time in UTC, or null | When the person became active |
| `items[].addedAt` | string, ISO 8601 date-time in UTC | When the membership row was created |
| `items[].whatsappConsent` | boolean | Agreed to WhatsApp reminders from this gym |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A filter, limit or cursor breaks a rule |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "status", "message": "Invalid option: expected one of \"ACTIVE\"|\"INVITED\"|\"PENDING\"|\"REMOVED\""}, {"field": "limit", "message": "Too big: expected number to be <=100"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members", "timestamp": "2026-12-13T16:17:39.148Z", "requestId": "5ed8cb78-4852-45d0-90c1-b960e43a9763"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.573Z", "requestId": "b628454e-83c2-423b-9e37-9b93c9d51c7a"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.575Z", "requestId": "07979b43-cc13-4d57-98c4-99b6993d7576"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.577Z", "requestId": "1f2e82bf-c0c1-4adb-b803-dd560f0b92f9"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.580Z", "requestId": "55dc2445-840f-4e60-b2d5-7175969e8ed9"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.584Z", "requestId": "83985402-354b-4b86-aa21-947428c5d94c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.587Z", "requestId": "8ecebb92-8942-4f18-a9c9-a8ebe83f0063"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.591Z", "requestId": "33187b79-86dc-40d8-a839-fc16dcf46c31"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members", "timestamp": "2026-12-13T16:17:46.728Z", "requestId": "a68c6ada-9a63-42be-ab62-88cdbfbc504d"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members", "timestamp": "2026-12-13T16:17:46.718Z", "requestId": "a5ad7a4d-8e00-4cc5-b6f4-98a88d441643"}
```

## POST /gyms/{gymId}/members: Add a member

- **Method and path:** `POST /api/v1/gyms/{gymId}/members`
- **Access:** Owner of the gym.
- **What it does:** Creates an INVITED member. The answer never reveals whether the number has an account. The person becomes ACTIVE at their next sign-in or token refresh, or by joining with the code. Someone removed or rejected before is invited again on the same row and must use `POST /gyms/{gymId}/membership/accept` or the code. No SMS is sent. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the membership, or reuses the old row and withdraws its WhatsApp consent. Writes `gym_member.added`, without the phone number.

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
| `name` | string | Yes | none | 2 to 60 characters after trimming; no control characters; repeated spaces become one |
| `phone` | string, E.164 | Yes | none | `+`, then 8 to 15 digits, first digit not 0. Indian numbers: `+91` and 10 digits starting with 6 to 9. Trimmed |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "Priya Iyer",
  "phone": "+919876543215"
}
```

**Success response:** `201 Created`

```json
{
  "memberId": "b22f7085-7563-4a60-84ef-70edcfb12194",
  "userId": null,
  "status": "INVITED",
  "registered": false,
  "name": "Priya Iyer",
  "username": null,
  "avatarUrl": null,
  "phone": "+919876543215",
  "phoneMasked": "+91******3215",
  "joinedAt": null,
  "addedAt": "2026-12-13T16:17:39.075Z",
  "whatsappConsent": false,
  "approvedAt": null,
  "removedAt": null,
  "whatsappConsentAt": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `memberId` | string, UUID | Membership id. Use it in `/members/{memberId}` routes |
| `userId` | string, UUID, or null | Account id; null until the person signs in |
| `status` | string: ACTIVE, INVITED, PENDING or REMOVED | Membership status. The detail route can also show REJECTED |
| `registered` | boolean | true when linked to a CALFIT account |
| `name` | string, or null | Account name, or the name the owner typed |
| `username` | string, or null | Username |
| `avatarUrl` | string, or null | Avatar URL. No route sets it yet |
| `phone` | string, E.164, or null | Full number for ACTIVE and INVITED people; null for the others |
| `phoneMasked` | string, or null | Masked number, for example +91******3211 |
| `joinedAt` | string, ISO 8601 date-time in UTC, or null | When the person became active |
| `addedAt` | string, ISO 8601 date-time in UTC | When the membership row was created |
| `whatsappConsent` | boolean | Agreed to WhatsApp reminders from this gym |
| `approvedAt` | string, ISO 8601 date-time in UTC, or null | When the owner approved, or the invitation was accepted |
| `removedAt` | string, ISO 8601 date-time in UTC, or null | When the person was removed or rejected |
| `whatsappConsentAt` | string, ISO 8601 date-time in UTC, or null | When consent was given |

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
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `MEMBER_EXISTS` | Already active, invited or waiting for approval |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "name", "message": "Name must be at least 2 characters"}, {"field": "phone", "message": "Phone number must be in international format, e.g. +919876543210"}, {"field": "phone", "message": "Enter a valid 10-digit Indian mobile number after +91"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members", "timestamp": "2026-12-13T16:17:39.057Z", "requestId": "027048f4-2c26-42a8-803c-438c1b1f340f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.592Z", "requestId": "fed1306a-6592-45aa-bc76-2bdf4ad1afa6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.594Z", "requestId": "93240a1b-9b41-49a1-bd73-586f4501d530"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.596Z", "requestId": "c5f58b68-4ae4-4f1c-96ab-ee9df19f9216"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.599Z", "requestId": "f1d0adda-bb7e-429c-9853-322901803746"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.602Z", "requestId": "aa9cc812-79ad-4e3f-b635-4c686b2fffd5"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.606Z", "requestId": "022f910e-2236-4e0f-85a6-4cda8f3eaca8"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members", "timestamp": "2026-12-13T16:17:35.609Z", "requestId": "aed4a358-4f68-4fb2-8f0d-5d5741612e1d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members", "timestamp": "2026-12-13T16:17:46.808Z", "requestId": "54fe6793-2f5a-4e47-831a-e71c0ffe8a10"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/members", "timestamp": "2026-12-13T16:17:46.840Z", "requestId": "13ffc35f-5b90-4514-be2c-7f75e838e501"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/members", "timestamp": "2026-12-13T16:17:46.850Z", "requestId": "598676da-2a82-4164-9184-b360e5aa2cd9"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members", "timestamp": "2026-12-13T16:17:46.796Z", "requestId": "f604ffc9-3f1b-4ee3-8d84-d82f918ccd1d"}
{"statusCode": 409, "error": "Conflict", "code": "MEMBER_EXISTS", "message": "This phone number is already in your member list or has a pending request.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members", "timestamp": "2026-12-13T16:17:39.095Z", "requestId": "d06aba8f-c735-44a0-95a9-7120067b81a5"}
```

## GET /gyms/{gymId}/members/summary: Count members by status

- **Method and path:** `GET /api/v1/gyms/{gymId}/members/summary`
- **Access:** Owner of the gym.
- **What it does:** Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/summary HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "active": 1,
  "invited": 2,
  "pending": 0,
  "removed": 0
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `active` | integer | Active |
| `invited` | integer | Invited |
| `pending` | integer | Waiting for approval |
| `removed` | integer | Removed |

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
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/summary", "timestamp": "2026-12-13T16:17:35.611Z", "requestId": "a2e428c1-ad8a-4c68-bdd4-ed628344a749"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/summary", "timestamp": "2026-12-13T16:17:35.612Z", "requestId": "473e392f-59d8-4f67-99cf-c65782d497f0"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/summary", "timestamp": "2026-12-13T16:17:35.614Z", "requestId": "e9cbf04b-d735-48e5-b496-4b0622093e6e"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/summary", "timestamp": "2026-12-13T16:17:35.619Z", "requestId": "9b7b672f-bfe8-4554-86ca-c13910066de6"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/summary", "timestamp": "2026-12-13T16:17:35.623Z", "requestId": "7f8e6d74-7f6b-49a5-b70f-c0ca03c2ed18"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/summary", "timestamp": "2026-12-13T16:17:35.627Z", "requestId": "da6e72d6-ab52-4347-8113-95ff7be4ccc9"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/summary", "timestamp": "2026-12-13T16:17:35.631Z", "requestId": "bf85e5dc-3539-4c14-ac81-8562421bd58b"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/summary", "timestamp": "2026-12-13T16:17:46.861Z", "requestId": "3d853970-e7d3-4672-b317-8606746bf3cc"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/summary", "timestamp": "2026-12-13T16:17:46.855Z", "requestId": "e3347134-0278-4313-81e7-5f24d2dbce65"}
```

## GET /gyms/{gymId}/members/{memberId}: One member

- **Method and path:** `GET /api/v1/gyms/{gymId}/members/{memberId}`
- **Access:** Owner of the gym.
- **What it does:** The list fields and three more dates. Works for any status, including REJECTED. Works in read-only and suspended gyms.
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
| `memberId` | string, UUID | Yes | Membership id (`memberId`), not a user id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
  "userId": "3f6433e4-16fa-474b-827c-880bfb4d102b",
  "status": "ACTIVE",
  "registered": true,
  "name": "Rohan Verma",
  "username": "rohan.verma",
  "avatarUrl": null,
  "phone": "+919876543211",
  "phoneMasked": "+91******3211",
  "joinedAt": "2026-11-03T06:00:00.000Z",
  "addedAt": "2026-12-13T16:17:38.131Z",
  "whatsappConsent": true,
  "approvedAt": "2026-12-13T16:17:38.204Z",
  "removedAt": null,
  "whatsappConsentAt": "2026-12-13T16:17:38.123Z"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `memberId` | string, UUID | Membership id. Use it in `/members/{memberId}` routes |
| `userId` | string, UUID, or null | Account id; null until the person signs in |
| `status` | string: ACTIVE, INVITED, PENDING or REMOVED | Membership status. The detail route can also show REJECTED |
| `registered` | boolean | true when linked to a CALFIT account |
| `name` | string, or null | Account name, or the name the owner typed |
| `username` | string, or null | Username |
| `avatarUrl` | string, or null | Avatar URL. No route sets it yet |
| `phone` | string, E.164, or null | Full number for ACTIVE and INVITED people; null for the others |
| `phoneMasked` | string, or null | Masked number, for example +91******3211 |
| `joinedAt` | string, ISO 8601 date-time in UTC, or null | When the person became active |
| `addedAt` | string, ISO 8601 date-time in UTC | When the membership row was created |
| `whatsappConsent` | boolean | Agreed to WhatsApp reminders from this gym |
| `approvedAt` | string, ISO 8601 date-time in UTC, or null | When the owner approved, or the invitation was accepted |
| `removedAt` | string, ISO 8601 date-time in UTC, or null | When the person was removed or rejected |
| `whatsappConsentAt` | string, ISO 8601 date-time in UTC, or null | When consent was given |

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
| 404 Not Found | `MEMBER_NOT_FOUND` | No member with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.632Z", "requestId": "e76aae86-0217-4510-a855-02510c2b945e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.635Z", "requestId": "029bde9c-cc81-4f39-a0f6-93e0e33b0a0e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.637Z", "requestId": "195864e7-7486-440a-8716-93aafd015ded"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.640Z", "requestId": "dda39c89-54b3-46b0-8169-d960a09e0f8e"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.644Z", "requestId": "db7ee494-44de-47f4-9687-2340f7b13d5d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.648Z", "requestId": "96339609-ab4d-4d6c-81a7-ff6d5e67ac43"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.652Z", "requestId": "4fa9f021-f776-4311-9a13-d92abd41eef9"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.914Z", "requestId": "d4080a1e-c5e1-4f93-82d6-fcd88ed716a8"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBER_NOT_FOUND", "message": "Member not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:39.264Z", "requestId": "0ab4e186-cddb-4702-a05f-132f8fdbba56"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.906Z", "requestId": "88416ae6-a903-475f-ae4b-75439f30e39d"}
```

## DELETE /gyms/{gymId}/members/{memberId}: Remove a member

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/members/{memberId}`
- **Access:** Owner of the gym.
- **What it does:** For ACTIVE and INVITED members. Access ends with the next request. Fees, check-ins and streak are kept. The person can ask to join again after 7 days, or the owner can add them sooner. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Sets the membership REMOVED, withdraws WhatsApp consent and writes `gym_member.removed`.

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
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/18066ba0-2711-438c-bbe0-2820010683c7 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `204 No Content`

The response has no body.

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
| 404 Not Found | `MEMBER_NOT_FOUND` | No member with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `MEMBER_NOT_REMOVABLE` | The person is not active or invited |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.653Z", "requestId": "7b6edeed-393c-4174-88cb-30f6561c45e6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.654Z", "requestId": "3307df07-13e7-4efb-b8f7-1e3094e7d8b2"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.657Z", "requestId": "30e9a793-98fd-4766-a13e-58dc1658bb1f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.660Z", "requestId": "0f486f87-090f-4c64-8bd5-32ac7afbe3bd"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.664Z", "requestId": "9093fd60-f2ca-496d-9606-1270867ac890"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.668Z", "requestId": "050dd125-5fe7-4aae-8bc4-322fae41d9ef"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:35.673Z", "requestId": "8080d06b-c741-43b1-8ec9-d8ca18254764"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.957Z", "requestId": "e2a63e0d-2c31-4bcc-8e51-2d746aab7610"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.977Z", "requestId": "f56ec522-60d6-4832-bc95-32b6064bf8aa"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.984Z", "requestId": "cb66cef0-1961-499b-aa6f-72d623fe4bf1"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBER_NOT_FOUND", "message": "Member not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:39.356Z", "requestId": "80251473-7633-49e7-bcc9-4159585baae1"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.952Z", "requestId": "dc28d581-717e-4693-8a1b-fdf9b893f18e"}
{"statusCode": 409, "error": "Conflict", "code": "MEMBER_NOT_REMOVABLE", "message": "Only active or invited members can be removed. Pending requests are handled with approve or reject.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/18066ba0-2711-438c-bbe0-2820010683c7", "timestamp": "2026-12-13T16:17:39.339Z", "requestId": "c6a97183-f5a3-4bd5-a639-6d39578248a9"}
```

## PUT /gyms/{gymId}/membership/whatsapp-consent: Change my WhatsApp consent

- **Method and path:** `PUT /api/v1/gyms/{gymId}/membership/whatsapp-consent`
- **Access:** Active member of the gym (the MEMBER role).
- **What it does:** The member turns this gym's WhatsApp reminders on or off. People added by the owner start without consent. Works in read-only and suspended gyms.
- **Database:** Updates the membership, adds or withdraws the consent record, and writes `gym_member.whatsapp_consent_changed`. Nothing is written when the answer is unchanged.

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
| `whatsappConsent` | boolean | Yes | none | `true` or `false` |

Unknown fields are ignored.

**Example request**

```http
PUT /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/whatsapp-consent HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "whatsappConsent": true
}
```

**Success response:** `200 OK`

```json
{
  "whatsappConsent": true
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `whatsappConsent` | boolean | The saved answer |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | whatsappConsent is not true or false |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 404 Not Found | `MEMBERSHIP_NOT_FOUND` | Active in the gym, but only as owner or trainer |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "whatsappConsent", "message": "Invalid input: expected boolean, received string"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:39.388Z", "requestId": "07327e0c-c5bc-4e82-b6dc-ed466842c218"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:35.675Z", "requestId": "b9000511-7ced-4fc8-9d9d-7c121c071132"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:35.676Z", "requestId": "c7e815e3-53b4-42ee-b042-4d82b899b96c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:35.679Z", "requestId": "eb2a6a9f-f24e-4437-b8b7-e36f3394cbdc"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:35.683Z", "requestId": "b055bddd-b18b-43ca-bbf5-28ff5040b903"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:35.686Z", "requestId": "a48c9f60-6a15-417e-a0d8-e20ceff67185"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:35.690Z", "requestId": "35a7ca3b-5d8e-4b94-9714-f879b97b8d4b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:35.694Z", "requestId": "643ba989-33fa-41c9-b6d4-16f8792234f8"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBERSHIP_NOT_FOUND", "message": "You are not a member of this gym.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:39.401Z", "requestId": "30aa56e2-e29a-4127-95df-596a0c19e5c5"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/membership/whatsapp-consent", "timestamp": "2026-12-13T16:17:46.989Z", "requestId": "30c5cd8a-77f7-468e-b096-b27a9b5fbc4b"}
```

## POST /gyms/{gymId}/membership/accept: Accept an invitation

- **Method and path:** `POST /api/v1/gyms/{gymId}/membership/accept`
- **Access:** The invited person.
- **What it does:** For a person with an account whose membership is INVITED, for example after being removed and added again. No gym code needed. A suspended gym answers `INVITATION_NOT_FOUND`.
- **Database:** Sets the membership ACTIVE, updates the consent record and writes `gym_member.invitation_accepted`.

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
| `whatsappConsent` | boolean | Yes | none | Agree to WhatsApp reminders from this gym |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/accept HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "whatsappConsent": false
}
```

**Success response:** `200 OK`

```json
{
  "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "gymName": "Iron Temple Gym",
  "status": "ACTIVE"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `gymId` | string, UUID | Gym id |
| `gymName` | string | Gym name |
| `status` | string: ACTIVE | New status |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | whatsappConsent is missing |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 404 Not Found | `INVITATION_NOT_FOUND` | No open invitation for this person, or the gym is suspended |
| 409 Conflict | `ALREADY_MEMBER` | Already an active member |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "whatsappConsent", "message": "Invalid input: expected boolean, received undefined"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/accept", "timestamp": "2026-12-13T16:17:39.434Z", "requestId": "27d4ad6a-4fce-4907-b141-c0e976c72fe0"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/accept", "timestamp": "2026-12-13T16:17:35.696Z", "requestId": "12fa1ae5-62fd-45e5-a79a-ec87ad17b436"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/accept", "timestamp": "2026-12-13T16:17:35.697Z", "requestId": "1435eb23-d8f0-454f-8468-97b4a3cd5dfc"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/accept", "timestamp": "2026-12-13T16:17:35.700Z", "requestId": "529a04fb-6e2f-4dc7-b23a-9c2462d9be08"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/accept", "timestamp": "2026-12-13T16:17:35.705Z", "requestId": "c380f61b-e34f-4df9-948c-889a22243b5c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/accept", "timestamp": "2026-12-13T16:17:35.710Z", "requestId": "83e4aebf-4a78-4d63-ae10-961fd51206a3"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/accept", "timestamp": "2026-12-13T16:17:35.715Z", "requestId": "117e2a58-29c2-4650-b03e-7a967ea96fe5"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/accept", "timestamp": "2026-12-13T16:17:35.719Z", "requestId": "4796fb33-7160-4ec4-8126-ddaf3dc2b5a4"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/membership/accept", "timestamp": "2026-12-13T16:17:45.756Z", "requestId": "ab7becc0-e5c8-4e5c-91db-15cb8b289269"}
{"statusCode": 404, "error": "Not Found", "code": "INVITATION_NOT_FOUND", "message": "No invitation found for you in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/membership/accept", "timestamp": "2026-12-13T16:17:39.426Z", "requestId": "bcf476bf-0243-4eec-905d-98a7b9b593db"}
{"statusCode": 409, "error": "Conflict", "code": "ALREADY_MEMBER", "message": "You are already a member of this gym.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/accept", "timestamp": "2026-12-13T16:17:39.415Z", "requestId": "123e1ede-176d-4fe5-b380-5a5f6396a07c"}
```

## GET /gyms/{gymId}/member-imports/template: Download the CSV template

- **Method and path:** `GET /api/v1/gyms/{gymId}/member-imports/template`
- **Access:** Owner of the gym.
- **What it does:** A CSV file with the header row only. It starts with a UTF-8 byte order mark so that Excel reads every script correctly. Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/template HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

`Content-Type: text/csv; charset=utf-8`, sent as the attachment `calfit-member-import-template.csv`. The text starts with a UTF-8 byte order mark and ends with a line break.

```csv
name,phone,plan,startDate,dueDate
```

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
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/template", "timestamp": "2026-12-13T16:17:35.912Z", "requestId": "f811f847-eda4-4583-a9cf-2e261ab3e32b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/template", "timestamp": "2026-12-13T16:17:35.913Z", "requestId": "9a3f393e-6c54-438b-a1fe-affe4607ac50"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/template", "timestamp": "2026-12-13T16:17:35.915Z", "requestId": "f928f85f-fef4-4938-9301-cc9541206862"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/template", "timestamp": "2026-12-13T16:17:35.919Z", "requestId": "6fb0d087-364a-4cd2-8f57-676eb242b2ea"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/template", "timestamp": "2026-12-13T16:17:35.922Z", "requestId": "7dccb2e0-e5cc-4a5d-ab6b-fb1ed084c4eb"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/template", "timestamp": "2026-12-13T16:17:35.926Z", "requestId": "97ec3a96-10c1-408a-abab-f52158c92330"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/template", "timestamp": "2026-12-13T16:17:35.929Z", "requestId": "516b69a1-5c1e-4987-bbeb-5513ca8e510c"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports/template", "timestamp": "2026-12-13T16:17:47.435Z", "requestId": "fc68152b-cc64-42fa-a694-f1e9fb9f64d9"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports/template", "timestamp": "2026-12-13T16:17:47.430Z", "requestId": "3a940448-c87c-48b7-9d9d-b4d50f219aec"}
```

## POST /gyms/{gymId}/member-imports/preview: Check a CSV file

- **Method and path:** `POST /api/v1/gyms/{gymId}/member-imports/preview`
- **Access:** Owner of the gym.
- **What it does:** Checks the file and every row and writes nothing. Works in read-only and suspended gyms.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `multipart/form-data` with a boundary (set by the HTTP client) |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `file` | file, multipart/form-data | Yes | none | One `.csv` file, at most 1 MB (1,048,576 bytes) and 1,000 member rows |

Other form fields are refused.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: multipart/form-data; boundary=----calfit

------calfit
Content-Disposition: form-data; name="file"; filename="members.csv"
Content-Type: text/csv

name,phone,plan,startDate,dueDate
Neha Gupta,9876543221,Monthly,2026-12-13,2026-12-18
"Khan, Imran",+91 98765-43222,,,
Sameer Joshi,09876543223,monthly,13/12/2026,
Neha G,919876543221,,,
Bad Phone,12345,,,
No Plan,9876543224,Yearly,2026-12-13,
------calfit--
```

**Success response:** `200 OK`

```json
{
  "fileName": "members.csv",
  "totalRows": 6,
  "counts": {
    "valid": 3,
    "invalid": 2,
    "duplicate": 1
  },
  "rows": [
    {
      "row": 2,
      "outcome": "VALID"
    },
    {
      "row": 3,
      "outcome": "VALID"
    },
    {
      "row": 4,
      "outcome": "VALID"
    },
    {
      "row": 5,
      "outcome": "DUPLICATE",
      "duplicateOf": 2,
      "errors": [
        {
          "field": null,
          "code": "DUPLICATE_IN_FILE",
          "message": "Same phone number as row 2."
        }
      ]
    },
    {
      "row": 6,
      "outcome": "INVALID",
      "errors": [
        {
          "field": "phone",
          "code": "INVALID_PHONE",
          "message": "Enter a 10-digit Indian mobile number. It may start with 0, 91 or +91; spaces, hyphens and brackets are ignored."
        }
      ]
    },
    {
      "row": 7,
      "outcome": "INVALID",
      "errors": [
        {
          "field": "plan",
          "code": "PLAN_NOT_FOUND",
          "message": "Plan not found."
        }
      ]
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `fileName` | string | Cleaned file name |
| `totalRows` | integer | Data rows, without blank lines |
| `counts` | object | Totals |
| `counts.valid` | integer | Rows that would be imported |
| `counts.invalid` | integer | Rows with errors |
| `counts.duplicate` | integer | Rows repeating an earlier number |
| `rows` | array of objects | One result per data row, in file order. Never contains names or phone numbers |
| `rows[].row` | integer | Spreadsheet row number; the header is row 1 |
| `rows[].outcome` | string: VALID (preview only), IMPORTED, INVALID, DUPLICATE or FAILED | What happened to the row |
| `rows[].duplicateOf` | integer | Only for DUPLICATE: the earlier row with the same phone number |
| `rows[].errors` | array of objects | Only for INVALID, DUPLICATE and FAILED: at most 6 errors |
| `rows[].errors[].field` | string: name, phone, plan, startDate or dueDate, or null | The column; null when the error is about the whole row |
| `rows[].errors[].code` | string | Row error code. See the table in this file |
| `rows[].errors[].message` | string | Text to show |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `IMPORT_FILE_REQUIRED` | No file in the form field "file", more than one file, or a broken multipart body |
| 400 Bad Request | `IMPORT_FILE_ENCODING` | The text is not valid UTF-8 |
| 400 Bad Request | `IMPORT_FILE_MALFORMED` | The quotation marks are broken |
| 400 Bad Request | `IMPORT_HEADER_INVALID` | The header row is missing, has an unknown or repeated column, or lacks name or phone |
| 400 Bad Request | `IMPORT_FILE_EMPTY` | There are no member rows under the header |
| 400 Bad Request | `IMPORT_TOO_MANY_ROWS` | More than 1,000 member rows |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 413 Payload Too Large | `IMPORT_FILE_TOO_LARGE` | The file is over 1 MB (1,048,576 bytes) |
| 415 Unsupported Media Type | `IMPORT_FILE_TYPE` | Not a .csv file, a wrong MIME type, or binary content |
| 500 Internal Server Error | `INTERNAL_SERVER_ERROR` | An unexpected server error † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_REQUIRED", "message": "Upload one CSV file in the form field \"file\".", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.837Z", "requestId": "aa755e83-4d47-4ebc-a5b1-2771a55c6449"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_ENCODING", "message": "The file is not UTF-8 text. In Excel, save it as \"CSV UTF-8 (Comma delimited)\".", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.905Z", "requestId": "a63e4009-12a9-4ea2-a1d8-93e933a269b8"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_MALFORMED", "message": "The file could not be read: check the quotation marks in row 2.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.918Z", "requestId": "84352923-a25d-46a4-8188-982f25890fa6"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_HEADER_INVALID", "message": "Column 2 of the header row is not one of: name, phone, plan, startDate, dueDate. Remove any extra or empty columns.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.931Z", "requestId": "44076708-5cc2-4752-91fb-c602ddc65cca"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_EMPTY", "message": "The file has no member rows under the header row.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.944Z", "requestId": "020d2fbe-4200-49a4-9dcf-79399762f537"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_TOO_MANY_ROWS", "message": "The file has more than 1000 member rows. Split it into smaller files.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.962Z", "requestId": "4711d221-6f51-4819-b4c1-1723a8375cc6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:35.931Z", "requestId": "664bc53c-c9fe-4bb6-b298-0e61a5cbff9f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:35.932Z", "requestId": "3659d388-0e2e-4b9e-be4f-21a984aa8dd9"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:35.934Z", "requestId": "5ed68c7c-820b-4382-aec6-d55b3db5c9c5"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:35.937Z", "requestId": "a3fb2ae0-87f9-4b0a-b0ac-396123a1c367"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:35.941Z", "requestId": "b8442be1-0a20-400e-ae75-bd0946120734"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:35.945Z", "requestId": "92836492-07d5-4bf7-95f7-cd3c9894f1ee"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:35.948Z", "requestId": "062b5fe4-cf43-4377-b3c8-365fd898705d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports/preview", "timestamp": "2026-12-13T16:17:47.468Z", "requestId": "1a937d82-caac-498f-8080-0cea34fc8798"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports/preview", "timestamp": "2026-12-13T16:17:47.462Z", "requestId": "bcfb60d9-edda-45cc-99c2-a39944d764fe"}
{"statusCode": 413, "error": "Payload Too Large", "code": "IMPORT_FILE_TOO_LARGE", "message": "The file is larger than 1 MB.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.879Z", "requestId": "4ec9dbb4-1f19-435e-820e-66838519a6e9"}
{"statusCode": 415, "error": "Unsupported Media Type", "code": "IMPORT_FILE_TYPE", "message": "Only CSV files (.csv) can be imported. Excel files must be saved as \"CSV UTF-8\" first.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/preview", "timestamp": "2026-12-13T16:17:40.892Z", "requestId": "78780620-ee1d-4e00-9dc8-298b76a95168"}
{"statusCode": 500, "error": "Internal Server Error", "code": "INTERNAL_SERVER_ERROR", "message": "Internal server error", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/preview", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## POST /gyms/{gymId}/member-imports: Import a CSV file

- **Method and path:** `POST /api/v1/gyms/{gymId}/member-imports`
- **Access:** Owner of the gym.
- **What it does:** Send the file again: the preview is not stored and every row is checked again. Each valid row is written in its own transaction, so one bad row never blocks the others. Imported people are INVITED and have not agreed to WhatsApp. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates a `member_imports` row. For each valid row: creates or reuses the membership, creates the first fee when a plan is given, and writes `gym_member.added` and `fee.assigned`. Ends with `member_import.completed` or `member_import.failed`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `Content-Type` | Yes | `multipart/form-data` with a boundary (set by the HTTP client) |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `file` | file, multipart/form-data | Yes | none | One `.csv` file, at most 1 MB (1,048,576 bytes) and 1,000 member rows |

Other form fields are refused.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: multipart/form-data; boundary=----calfit

------calfit
Content-Disposition: form-data; name="file"; filename="members.csv"
Content-Type: text/csv

name,phone,plan,startDate,dueDate
Neha Gupta,9876543221,Monthly,2026-12-13,2026-12-18
"Khan, Imran",+91 98765-43222,,,
Sameer Joshi,09876543223,monthly,13/12/2026,
Neha G,919876543221,,,
Bad Phone,12345,,,
No Plan,9876543224,Yearly,2026-12-13,
------calfit--
```

**Success response:** `201 Created`

```json
{
  "importId": "06166bfc-2db3-4872-aabb-265f4a69b5fd",
  "fileName": "members.csv",
  "status": "COMPLETED",
  "totalRows": 6,
  "counts": {
    "created": 3,
    "skipped": 3,
    "failed": 0
  },
  "rows": [
    {
      "row": 2,
      "outcome": "IMPORTED",
      "memberId": "01a16c1c-841b-412a-a020-8e06577857fb",
      "feeId": "6f1ca67a-5850-4a19-8bd5-830207f4c1c2"
    },
    {
      "row": 3,
      "outcome": "IMPORTED",
      "memberId": "bf49548a-2923-4c71-b024-357f71847db0",
      "feeId": null
    },
    {
      "row": 4,
      "outcome": "IMPORTED",
      "memberId": "8a9c388d-f58e-4c4b-8960-4f03676e237d",
      "feeId": "5210ca50-fcb7-421e-986c-fe9188f40c4b"
    },
    {
      "row": 5,
      "outcome": "DUPLICATE",
      "duplicateOf": 2,
      "errors": [
        {
          "field": null,
          "code": "DUPLICATE_IN_FILE",
          "message": "Same phone number as row 2."
        }
      ]
    },
    {
      "row": 6,
      "outcome": "INVALID",
      "errors": [
        {
          "field": "phone",
          "code": "INVALID_PHONE",
          "message": "Enter a 10-digit Indian mobile number. It may start with 0, 91 or +91; spaces, hyphens and brackets are ignored."
        }
      ]
    },
    {
      "row": 7,
      "outcome": "INVALID",
      "errors": [
        {
          "field": "plan",
          "code": "PLAN_NOT_FOUND",
          "message": "Plan not found."
        }
      ]
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `importId` | string, UUID | Import id |
| `fileName` | string | File name, cleaned and cut to 100 characters |
| `status` | string: COMPLETED | Always COMPLETED with a 201 |
| `totalRows` | integer | Data rows, without blank lines |
| `counts` | object | Totals |
| `counts.created` | integer | Rows imported |
| `counts.skipped` | integer | INVALID and DUPLICATE rows |
| `counts.failed` | integer | Rows that failed while being written |
| `rows` | array of objects | One result per data row, in file order. Never contains names or phone numbers |
| `rows[].row` | integer | Spreadsheet row number; the header is row 1 |
| `rows[].outcome` | string: VALID (preview only), IMPORTED, INVALID, DUPLICATE or FAILED | What happened to the row |
| `rows[].duplicateOf` | integer | Only for DUPLICATE: the earlier row with the same phone number |
| `rows[].errors` | array of objects | Only for INVALID, DUPLICATE and FAILED: at most 6 errors |
| `rows[].errors[].field` | string: name, phone, plan, startDate or dueDate, or null | The column; null when the error is about the whole row |
| `rows[].errors[].code` | string | Row error code. See the table in this file |
| `rows[].errors[].message` | string | Text to show |
| `rows[].memberId` | string, UUID | Only for IMPORTED: the membership created or reused |
| `rows[].feeId` | string, UUID, or null | Only for IMPORTED: the first fee, or null when the row had no plan |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `IMPORT_FILE_REQUIRED` | No file in the form field "file", more than one file, or a broken multipart body |
| 400 Bad Request | `IMPORT_FILE_ENCODING` | The text is not valid UTF-8 |
| 400 Bad Request | `IMPORT_FILE_MALFORMED` | The quotation marks are broken |
| 400 Bad Request | `IMPORT_HEADER_INVALID` | The header row is missing, has an unknown or repeated column, or lacks name or phone |
| 400 Bad Request | `IMPORT_FILE_EMPTY` | There are no member rows under the header |
| 400 Bad Request | `IMPORT_TOO_MANY_ROWS` | More than 1,000 member rows |
| 400 Bad Request | `IMPORT_RESULTS_TOO_LARGE` | The row report could be over 2 MB. Nothing is written † |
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
| 413 Payload Too Large | `IMPORT_FILE_TOO_LARGE` | The file is over 1 MB (1,048,576 bytes) |
| 415 Unsupported Media Type | `IMPORT_FILE_TYPE` | Not a .csv file, a wrong MIME type, or binary content |
| 500 Internal Server Error | `INTERNAL_SERVER_ERROR` | The import stopped at an unexpected error. Rows imported before it are kept: see the import history † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_REQUIRED", "message": "Upload one CSV file in the form field \"file\".", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:40.975Z", "requestId": "958f3a83-bbcf-4666-8626-337d035f5bb8"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_ENCODING", "message": "The file is not UTF-8 text. In Excel, save it as \"CSV UTF-8 (Comma delimited)\".", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.046Z", "requestId": "8631194c-8184-40ab-9383-b6c546c67ad1"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_MALFORMED", "message": "The file could not be read: check the quotation marks in row 2.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.057Z", "requestId": "e68f608f-ab90-4b51-8939-d8118492e040"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_HEADER_INVALID", "message": "Column 2 of the header row is not one of: name, phone, plan, startDate, dueDate. Remove any extra or empty columns.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.069Z", "requestId": "733f9033-4c1f-499d-b797-75f3eb4efa22"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_FILE_EMPTY", "message": "The file has no member rows under the header row.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.080Z", "requestId": "9117e80d-0dc7-411d-aef0-4511396e8e91"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_TOO_MANY_ROWS", "message": "The file has more than 1000 member rows. Split it into smaller files.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.093Z", "requestId": "c81c78d0-8155-4001-912b-9f944a9025e0"}
{"statusCode": 400, "error": "Bad Request", "code": "IMPORT_RESULTS_TOO_LARGE", "message": "The import report for this file would be too large to store. Split it into smaller files.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.950Z", "requestId": "1f0b9e51-80ff-4ad1-81f8-71a80dee1a02"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.951Z", "requestId": "3e1361c2-ae52-4c93-b9df-6e4cfbc8fafe"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.953Z", "requestId": "64fcdd88-c3d9-4791-ab19-b25b22f9775d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.956Z", "requestId": "9906acae-b675-447f-97b8-aede7cc05619"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.960Z", "requestId": "97972dc8-6e28-4796-a5e9-8e1275bf6eb7"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.964Z", "requestId": "dd61cd8e-7082-4801-9024-31e8b163eb4c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.967Z", "requestId": "ba02abb8-8812-44eb-a276-3a953977f08d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports", "timestamp": "2026-12-13T16:17:47.514Z", "requestId": "3df7d733-9b15-411b-9b7e-8220a6ec1565"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/member-imports", "timestamp": "2026-12-13T16:17:47.548Z", "requestId": "9802936d-7a7b-4c4c-a38b-dae0ddb0017d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/member-imports", "timestamp": "2026-12-13T16:17:47.553Z", "requestId": "b8765cad-7fd9-4bb2-ac91-c6b2a61d425b"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports", "timestamp": "2026-12-13T16:17:47.508Z", "requestId": "43f028cd-7640-4f5d-b701-d0ad2833ecb2"}
{"statusCode": 413, "error": "Payload Too Large", "code": "IMPORT_FILE_TOO_LARGE", "message": "The file is larger than 1 MB.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.020Z", "requestId": "f661c3c7-1986-49e4-8e19-55daac101857"}
{"statusCode": 415, "error": "Unsupported Media Type", "code": "IMPORT_FILE_TYPE", "message": "Only CSV files (.csv) can be imported. Excel files must be saved as \"CSV UTF-8\" first.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.034Z", "requestId": "f13b00b6-a50b-4b75-b0a0-43fe577fd5d9"}
{"statusCode": 500, "error": "Internal Server Error", "code": "INTERNAL_SERVER_ERROR", "message": "Internal server error", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## GET /gyms/{gymId}/member-imports: List imports

- **Method and path:** `GET /api/v1/gyms/{gymId}/member-imports`
- **Access:** Owner of the gym.
- **What it does:** Newest first. Works in read-only and suspended gyms.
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
| `limit` | integer | No | 20 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports?limit=10 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "importId": "06166bfc-2db3-4872-aabb-265f4a69b5fd",
      "fileName": "members.csv",
      "status": "COMPLETED",
      "totalRows": 6,
      "importedRows": 3,
      "failedRows": 3,
      "createdAt": "2026-12-13T16:17:41.117Z",
      "completedAt": "2026-12-13T16:17:41.150Z"
    }
  ],
  "nextCursor": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].importId` | string, UUID | Import id |
| `items[].fileName` | string | File name, cleaned and cut to 100 characters |
| `items[].status` | string: PROCESSING, COMPLETED or FAILED | Import status |
| `items[].totalRows` | integer | Data rows, without blank lines |
| `items[].importedRows` | integer | Rows imported |
| `items[].failedRows` | integer | All other rows: skipped and failed |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | Start |
| `items[].completedAt` | string, ISO 8601 date-time in UTC, or null | End; null while processing |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "limit", "message": "Too big: expected number to be <=100"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports", "timestamp": "2026-12-13T16:17:41.168Z", "requestId": "1c460b58-0b12-4851-aaca-3408afb98e68"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.969Z", "requestId": "039d6d55-604b-4e34-ba90-c098a81a44fc"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.970Z", "requestId": "01c9d916-cf66-49e5-898f-fe2c2ead271c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.972Z", "requestId": "15e0bf65-335e-48c3-99b6-3d7088c27f95"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.975Z", "requestId": "eff7c3d3-fdb5-43aa-a8a1-edbbf758eef3"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.979Z", "requestId": "ebe0240c-bbef-4c6d-8337-33cd9c84c3aa"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.983Z", "requestId": "5475eb3e-cd5e-4785-8138-1b10d5b0bbfc"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports", "timestamp": "2026-12-13T16:17:35.986Z", "requestId": "e33aa7e4-ddfe-4e51-b3a0-995d39836c48"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports", "timestamp": "2026-12-13T16:17:47.563Z", "requestId": "8d390c5a-e13b-4ccd-89dc-3724c87160cf"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports", "timestamp": "2026-12-13T16:17:47.558Z", "requestId": "e127a7ec-a6e0-4d3e-bb08-3f547395b450"}
```

## GET /gyms/{gymId}/member-imports/{importId}: One import with its rows

- **Method and path:** `GET /api/v1/gyms/{gymId}/member-imports/{importId}`
- **Access:** Owner of the gym.
- **What it does:** Works in read-only and suspended gyms.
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
| `importId` | string, UUID | Yes | Import id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/06166bfc-2db3-4872-aabb-265f4a69b5fd HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "importId": "06166bfc-2db3-4872-aabb-265f4a69b5fd",
  "fileName": "members.csv",
  "status": "COMPLETED",
  "totalRows": 6,
  "importedRows": 3,
  "failedRows": 3,
  "createdAt": "2026-12-13T16:17:41.117Z",
  "completedAt": "2026-12-13T16:17:41.150Z",
  "uploadedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
  "counts": {
    "created": 3,
    "skipped": 3,
    "failed": 0
  },
  "rows": [
    {
      "row": 2,
      "feeId": "6f1ca67a-5850-4a19-8bd5-830207f4c1c2",
      "outcome": "IMPORTED",
      "memberId": "01a16c1c-841b-412a-a020-8e06577857fb"
    },
    {
      "row": 3,
      "feeId": null,
      "outcome": "IMPORTED",
      "memberId": "bf49548a-2923-4c71-b024-357f71847db0"
    },
    {
      "row": 4,
      "feeId": "5210ca50-fcb7-421e-986c-fe9188f40c4b",
      "outcome": "IMPORTED",
      "memberId": "8a9c388d-f58e-4c4b-8960-4f03676e237d"
    },
    {
      "row": 5,
      "errors": [
        {
          "code": "DUPLICATE_IN_FILE",
          "field": null,
          "message": "Same phone number as row 2."
        }
      ],
      "outcome": "DUPLICATE",
      "duplicateOf": 2
    },
    {
      "row": 6,
      "errors": [
        {
          "code": "INVALID_PHONE",
          "field": "phone",
          "message": "Enter a 10-digit Indian mobile number. It may start with 0, 91 or +91; spaces, hyphens and brackets are ignored."
        }
      ],
      "outcome": "INVALID"
    },
    {
      "row": 7,
      "errors": [
        {
          "code": "PLAN_NOT_FOUND",
          "field": "plan",
          "message": "Plan not found."
        }
      ],
      "outcome": "INVALID"
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `importId` | string, UUID | Import id |
| `fileName` | string | File name, cleaned and cut to 100 characters |
| `status` | string: PROCESSING, COMPLETED or FAILED | Import status |
| `totalRows` | integer | Data rows, without blank lines |
| `importedRows` | integer | Rows imported |
| `failedRows` | integer | All other rows: skipped and failed |
| `createdAt` | string, ISO 8601 date-time in UTC | Start |
| `completedAt` | string, ISO 8601 date-time in UTC, or null | End; null while processing |
| `uploadedById` | string, UUID | User who uploaded it |
| `counts` | object | Totals |
| `counts.created` | integer | Rows imported |
| `counts.skipped` | integer | INVALID and DUPLICATE rows |
| `counts.failed` | integer | Rows that failed while being written |
| `rows` | array of objects | One result per data row, in file order. Never contains names or phone numbers |
| `rows[].row` | integer | Spreadsheet row number; the header is row 1 |
| `rows[].outcome` | string: VALID (preview only), IMPORTED, INVALID, DUPLICATE or FAILED | What happened to the row |
| `rows[].duplicateOf` | integer | Only for DUPLICATE: the earlier row with the same phone number |
| `rows[].errors` | array of objects | Only for INVALID, DUPLICATE and FAILED: at most 6 errors |
| `rows[].errors[].field` | string: name, phone, plan, startDate or dueDate, or null | The column; null when the error is about the whole row |
| `rows[].errors[].code` | string | Row error code. See the table in this file |
| `rows[].errors[].message` | string | Text to show |
| `rows[].memberId` | string, UUID | Only for IMPORTED: the membership created or reused |
| `rows[].feeId` | string, UUID, or null | Only for IMPORTED: the first fee, or null when the row had no plan |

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
| 404 Not Found | `IMPORT_NOT_FOUND` | No import with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/e4d909c2-90d0-4b1c-8a3e-5f6a7b8c9d0e", "timestamp": "2026-12-13T16:17:35.987Z", "requestId": "4bd2c9f0-b665-41f6-9079-50c5fd95326c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/e4d909c2-90d0-4b1c-8a3e-5f6a7b8c9d0e", "timestamp": "2026-12-13T16:17:35.989Z", "requestId": "7d6f4090-eb59-446f-be47-07bf0882a2f6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/e4d909c2-90d0-4b1c-8a3e-5f6a7b8c9d0e", "timestamp": "2026-12-13T16:17:35.991Z", "requestId": "f2324c7d-40aa-4f94-aa5a-a24b511e49a7"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/e4d909c2-90d0-4b1c-8a3e-5f6a7b8c9d0e", "timestamp": "2026-12-13T16:17:35.994Z", "requestId": "aa0f69cc-035f-4dd2-b2c0-942c5c8c26a4"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/e4d909c2-90d0-4b1c-8a3e-5f6a7b8c9d0e", "timestamp": "2026-12-13T16:17:35.997Z", "requestId": "549973eb-0b7f-4057-bf7e-b9e0acd9eae8"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/e4d909c2-90d0-4b1c-8a3e-5f6a7b8c9d0e", "timestamp": "2026-12-13T16:17:36.001Z", "requestId": "22bdf0c9-e788-4ac6-ba4b-9c8d51fbbd45"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/member-imports/e4d909c2-90d0-4b1c-8a3e-5f6a7b8c9d0e", "timestamp": "2026-12-13T16:17:36.005Z", "requestId": "575417fd-73dc-4f9c-9b97-4f46d808fb15"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.601Z", "requestId": "6eec91b2-d20c-4669-9774-a44f69f7ba8b"}
{"statusCode": 404, "error": "Not Found", "code": "IMPORT_NOT_FOUND", "message": "Import not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/member-imports/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:41.181Z", "requestId": "a132bb32-1d73-4652-8d20-25e812b6f726"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/member-imports/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.595Z", "requestId": "688ac9b0-955f-4998-a4ab-cd1e5299fbda"}
```
