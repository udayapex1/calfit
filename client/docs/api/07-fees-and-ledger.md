# Fee tracking and ledger

Fee plans, fees, payments, reversals and waivers. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`GET /gyms/{gymId}/plans`](#get-gymsgymidplans-list-fee-plans) | List fee plans | Owner of the gym |
| [`POST /gyms/{gymId}/plans`](#post-gymsgymidplans-create-a-fee-plan) | Create a fee plan | Owner of the gym |
| [`PATCH /gyms/{gymId}/plans/{planId}`](#patch-gymsgymidplansplanid-edit-or-deactivate-a-fee-plan) | Edit or deactivate a fee plan | Owner of the gym |
| [`POST /gyms/{gymId}/members/{memberId}/fees`](#post-gymsgymidmembersmemberidfees-give-a-member-a-fee) | Give a member a fee | Owner of the gym |
| [`GET /gyms/{gymId}/fees`](#get-gymsgymidfees-list-fees) | List fees | Owner of the gym |
| [`GET /gyms/{gymId}/fees/{feeId}`](#get-gymsgymidfeesfeeid-one-fee-with-its-payments) | One fee with its payments | Owner of the gym |
| [`POST /gyms/{gymId}/fees/{feeId}/payments`](#post-gymsgymidfeesfeeidpayments-record-a-payment) | Record a payment | Owner of the gym |
| [`POST /gyms/{gymId}/fees/{feeId}/payments/{paymentId}/reverse`](#post-gymsgymidfeesfeeidpaymentspaymentidreverse-reverse-a-payment) | Reverse a payment | Owner of the gym |
| [`POST /gyms/{gymId}/fees/{feeId}/waive`](#post-gymsgymidfeesfeeidwaive-waive-the-balance) | Waive the balance | Owner of the gym |
| [`GET /gyms/{gymId}/membership/fees`](#get-gymsgymidmembershipfees-my-fees) | My fees | Active member of the gym (the MEMBER role) |

## Ledger rules

- `status` is worked out when the fee is read. WAIVED and PAID come first. An unpaid fee is OVERDUE when its due date is before today (IST), otherwise PARTIAL when something was paid and PENDING when nothing was.
- The ledger is append-only. A payment is never edited or deleted; it is reversed by a negative entry.
- Payments are numbered `R-000001`, `R-000002` and so on, and reversals `X-000001`, `X-000002` and so on, separately for each gym.
- Two fees of one member may not cover the same day, unless one of them was waived.

## GET /gyms/{gymId}/plans: List fee plans

- **Method and path:** `GET /api/v1/gyms/{gymId}/plans`
- **Access:** Owner of the gym.
- **What it does:** Active plans first, then by duration and name. Works in read-only and suspended gyms.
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
| `includeInactive` | string | No | `false` | `true` or `false` |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans?includeInactive=true HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
      "name": "Monthly",
      "description": "Full gym access",
      "durationDays": 30,
      "price": 1200,
      "isActive": true,
      "createdAt": "2026-12-13T16:17:39.553Z"
    },
    {
      "planId": "d813a822-3ffc-4323-85da-47496b9c463b",
      "name": "Quarterly",
      "description": "Three months, full access",
      "durationDays": 90,
      "price": 3200.5,
      "isActive": true,
      "createdAt": "2026-12-13T16:17:39.592Z"
    },
    {
      "planId": "44450386-afee-4b73-a28b-cf78e708e50c",
      "name": "Student",
      "description": null,
      "durationDays": 30,
      "price": 800,
      "isActive": false,
      "createdAt": "2026-12-13T16:17:39.612Z"
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | Plans |
| `items[].planId` | string, UUID | Fee plan id |
| `items[].name` | string | Plan name |
| `items[].description` | string, or null | Description |
| `items[].durationDays` | integer | Days covered by one fee |
| `items[].price` | number | Rupees |
| `items[].isActive` | boolean | Only active plans can be assigned |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | When the plan was created |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | includeInactive is not "true" or "false" |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "includeInactive", "message": "Invalid option: expected one of \"true\"|\"false\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans", "timestamp": "2026-12-13T16:17:39.713Z", "requestId": "418476c5-3d89-41cb-a0da-6af166a799de"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.721Z", "requestId": "762e65c4-a284-46d8-abb3-a25ee132d60c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.723Z", "requestId": "f1a58353-1c92-4d61-8fe8-c239b8efa22c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.726Z", "requestId": "95f8bdb0-6fc1-4821-b17a-c2caf0b8d009"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.731Z", "requestId": "7940b487-3290-44ac-88cc-be3738948145"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.739Z", "requestId": "ad82ca40-d714-4517-a741-16013fb0950e"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.742Z", "requestId": "1abcfa73-fd19-433a-80ba-7deef37b68ac"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.746Z", "requestId": "abf943b2-a12e-403a-abf9-b2929cfa9d04"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plans", "timestamp": "2026-12-13T16:17:47.052Z", "requestId": "28e5f2ab-ae0a-4a9f-8637-92ca51b6dd4c"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plans", "timestamp": "2026-12-13T16:17:47.046Z", "requestId": "49be355c-1449-4451-8816-90b3ce5d6639"}
```

## POST /gyms/{gymId}/plans: Create a fee plan

- **Method and path:** `POST /api/v1/gyms/{gymId}/plans`
- **Access:** Owner of the gym.
- **What it does:** A gym can have 50 plans, counting inactive ones. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the plan and writes `plan.created`.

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
| `name` | string | Yes | none | 2 to 60 characters after trimming; no control characters; repeated spaces become one. Unique in the gym, ignoring case |
| `description` | string | No | null | At most 200 characters; one line |
| `durationDays` | integer | Yes | none | 1 to 365 |
| `price` | number | Yes | none | Rupees, 1 to 1000000, at most 2 decimals |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "Monthly",
  "description": "Full gym access",
  "durationDays": 30,
  "price": 1200
}
```

**Success response:** `201 Created`

```json
{
  "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
  "name": "Monthly",
  "description": "Full gym access",
  "durationDays": 30,
  "price": 1200,
  "isActive": true,
  "createdAt": "2026-12-13T16:17:39.553Z"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `planId` | string, UUID | Fee plan id |
| `name` | string | Plan name |
| `description` | string, or null | Description |
| `durationDays` | integer | Days covered by one fee |
| `price` | number | Rupees |
| `isActive` | boolean | Only active plans can be assigned |
| `createdAt` | string, ISO 8601 date-time in UTC | When the plan was created |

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
| 409 Conflict | `PLAN_NAME_TAKEN` | Another plan has this name, ignoring case |
| 409 Conflict | `PLAN_LIMIT_REACHED` | The gym already has 50 plans, counting inactive ones |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "name", "message": "Name must be at least 2 characters"}, {"field": "durationDays", "message": "Duration can be at most 365 days"}, {"field": "price", "message": "Amount must be between Rs 1 and Rs 10,00,000"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans", "timestamp": "2026-12-13T16:17:39.531Z", "requestId": "eb74cd3f-9dd0-479d-8b15-50df7abb7cf4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.747Z", "requestId": "b8ca6e3e-6a04-4c3f-90e1-5eed379cf463"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.748Z", "requestId": "89c744b7-f59d-4c6c-a902-c35a62720bbe"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.750Z", "requestId": "2358206c-c588-4731-8e92-d891853801f8"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.754Z", "requestId": "17f70c61-2534-47f0-bee5-1f494857b67e"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.757Z", "requestId": "2b8d9820-b178-40dd-88de-f30eb1908f56"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.761Z", "requestId": "b5cdf209-35f1-4017-8ccd-ce02c715febf"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans", "timestamp": "2026-12-13T16:17:35.764Z", "requestId": "8b2f4a63-5ca2-46ea-847a-a5df912aa4b1"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plans", "timestamp": "2026-12-13T16:17:47.090Z", "requestId": "9977aabc-a576-4ec9-8839-a0aea948e641"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/plans", "timestamp": "2026-12-13T16:17:47.110Z", "requestId": "7d0328af-6518-4460-a8d9-f70bb93ef08d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/plans", "timestamp": "2026-12-13T16:17:47.115Z", "requestId": "b1df23ec-40c4-4f9c-807b-324466732d5d"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plans", "timestamp": "2026-12-13T16:17:47.084Z", "requestId": "40c61ccb-5b12-46ee-95cc-9e0803cd1716"}
{"statusCode": 409, "error": "Conflict", "code": "PLAN_NAME_TAKEN", "message": "You already have a plan with this name.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans", "timestamp": "2026-12-13T16:17:39.574Z", "requestId": "f3bd5351-f19b-4b21-9f5b-aff58bb4e320"}
{"statusCode": 409, "error": "Conflict", "code": "PLAN_LIMIT_REACHED", "message": "A gym can have up to 50 plans. Deactivate or reuse an existing one.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plans", "timestamp": "2026-12-13T16:17:39.884Z", "requestId": "feed46c4-4bcb-4474-b55e-4e898d5c8854"}
```

## PATCH /gyms/{gymId}/plans/{planId}: Edit or deactivate a fee plan

- **Method and path:** `PATCH /api/v1/gyms/{gymId}/plans/{planId}`
- **Access:** Owner of the gym.
- **What it does:** Changes apply to new fees only. Plans are never deleted: send `isActive: false`. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Updates the plan and writes `plan.updated`.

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
| `planId` | string, UUID | Yes | Fee plan id |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `name` | string | No | none | 2 to 60 characters after trimming; no control characters; repeated spaces become one. Unique in the gym, ignoring case |
| `description` | string | No | none | At most 200 characters; `""` clears it |
| `durationDays` | integer | No | none | 1 to 365 |
| `price` | number | No | none | Rupees, 1 to 1000000, at most 2 decimals |
| `isActive` | boolean | No | none | `false` stops new fees; `true` allows them again |

Unknown fields are refused. At least one field is required.

**Example request**

```http
PATCH /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans/d813a822-3ffc-4323-85da-47496b9c463b HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "price": 3200.5,
  "description": "Three months, full access"
}
```

**Success response:** `200 OK`

```json
{
  "planId": "d813a822-3ffc-4323-85da-47496b9c463b",
  "name": "Quarterly",
  "description": "Three months, full access",
  "durationDays": 90,
  "price": 3200.5,
  "isActive": true,
  "createdAt": "2026-12-13T16:17:39.592Z"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `planId` | string, UUID | Fee plan id |
| `name` | string | Plan name |
| `description` | string, or null | Description |
| `durationDays` | integer | Days covered by one fee |
| `price` | number | Rupees |
| `isActive` | boolean | Only active plans can be assigned |
| `createdAt` | string, ISO 8601 date-time in UTC | When the plan was created |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | An empty body, an unknown field, or a rule is broken |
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
| 404 Not Found | `PLAN_NOT_FOUND` | No plan with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `PLAN_NAME_TAKEN` | Another plan has this name, ignoring case |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"message": "Provide at least one field to update"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans/d813a822-3ffc-4323-85da-47496b9c463b", "timestamp": "2026-12-13T16:17:39.677Z", "requestId": "bd5c81a7-5bc0-48c4-8f6a-7aaa21b512b4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans/3f333df6-90a4-4fda-8dd3-9485d27cee36", "timestamp": "2026-12-13T16:17:35.766Z", "requestId": "0969249d-9c72-4879-8e19-9a888ff68448"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans/3f333df6-90a4-4fda-8dd3-9485d27cee36", "timestamp": "2026-12-13T16:17:35.767Z", "requestId": "87a00c1a-dd8b-4ab1-b4ce-4d6141f01a7b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans/3f333df6-90a4-4fda-8dd3-9485d27cee36", "timestamp": "2026-12-13T16:17:35.769Z", "requestId": "f2ab21a6-cb17-4912-b85a-7245d25f8153"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans/3f333df6-90a4-4fda-8dd3-9485d27cee36", "timestamp": "2026-12-13T16:17:35.772Z", "requestId": "8f5f9404-5ba4-49e6-8607-ccfb8d4ce622"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans/3f333df6-90a4-4fda-8dd3-9485d27cee36", "timestamp": "2026-12-13T16:17:35.775Z", "requestId": "321af283-35fd-4100-9942-f961588c2380"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans/3f333df6-90a4-4fda-8dd3-9485d27cee36", "timestamp": "2026-12-13T16:17:35.779Z", "requestId": "9bec68a3-c733-4cd3-b43c-eae623787f7c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plans/3f333df6-90a4-4fda-8dd3-9485d27cee36", "timestamp": "2026-12-13T16:17:35.782Z", "requestId": "67826cb6-5457-4c9a-b9cf-486dbd6e7b5d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plans/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.125Z", "requestId": "d9337796-05df-4262-9bb6-400dc72887e7"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/plans/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.143Z", "requestId": "ee348d01-b4fa-44bf-9bf4-96a25a1fd62d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/plans/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.148Z", "requestId": "b67b0086-ef21-493d-a3e7-ed202edbac0e"}
{"statusCode": 404, "error": "Not Found", "code": "PLAN_NOT_FOUND", "message": "Plan not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:39.689Z", "requestId": "84c98692-e3a7-4d54-8bfd-05d0e3e172bb"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plans/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.120Z", "requestId": "fd065013-a44e-4b1f-a95f-d22c460c8581"}
{"statusCode": 409, "error": "Conflict", "code": "PLAN_NAME_TAKEN", "message": "You already have a plan with this name.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plans/d813a822-3ffc-4323-85da-47496b9c463b", "timestamp": "2026-12-13T16:17:39.669Z", "requestId": "dcd50916-fcfa-45bd-b3b4-a13e2d27b645"}
```

## POST /gyms/{gymId}/members/{memberId}/fees: Give a member a fee

- **Method and path:** `POST /api/v1/gyms/{gymId}/members/{memberId}/fees`
- **Access:** Owner of the gym.
- **What it does:** Creates one fee for one period. Renew with the same call and the next start date: nothing renews by itself. Works for ACTIVE and INVITED members. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the fee and writes `fee.assigned`, including any discount reason. The member gets no notification.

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
| `memberId` | string, UUID | Yes | Membership id (`memberId`), not a user id |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `planId` | string, UUID | Yes | none | An active plan of this gym |
| `startDate` | string, YYYY-MM-DD | Yes | none | 90 days ago to 365 days ahead |
| `dueDate` | string, YYYY-MM-DD | No | startDate | 30 days before the start to the last day of the period |
| `amount` | number | No | the plan price | Rupees, 1 to 1000000, at most 2 decimals |
| `amountReason` | string | No | none | 3 to 200 characters. Required when amount differs from the plan price |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/fees HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
  "startDate": "2026-12-03",
  "dueDate": "2026-12-07",
  "amount": 1000,
  "amountReason": "Student discount"
}
```

**Success response:** `201 Created`

```json
{
  "feeId": "81505ae3-e317-41e0-9827-31774620ee80",
  "plan": {
    "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
    "name": "Monthly"
  },
  "periodStart": "2026-12-03",
  "periodEnd": "2027-01-01",
  "dueDate": "2026-12-07",
  "amount": 1000,
  "amountPaid": 0,
  "balance": 1000,
  "waivedAmount": 0,
  "status": "OVERDUE",
  "paidAt": null,
  "createdAt": "2026-12-13T16:17:40.075Z",
  "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
  "member": {
    "name": "Rohan Verma",
    "avatarUrl": null,
    "phone": "+919876543211",
    "phoneMasked": "+91******3211",
    "status": "ACTIVE"
  },
  "payments": []
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `feeId` | string, UUID | Fee id |
| `plan` | object, or null | The plan the fee was created from |
| `plan.planId` | string, UUID | Plan id |
| `plan.name` | string | Current name of the plan |
| `periodStart` | string, YYYY-MM-DD (IST calendar day) | First day covered |
| `periodEnd` | string, YYYY-MM-DD (IST calendar day) | Last day covered: periodStart + durationDays - 1 |
| `dueDate` | string, YYYY-MM-DD (IST calendar day) | Last day to pay without being overdue |
| `amount` | number | Rupees charged |
| `amountPaid` | number | Rupees paid so far, after reversals |
| `balance` | number | Rupees still owed; 0 when waived |
| `waivedAmount` | number | Rupees forgiven |
| `status` | string: PENDING, PARTIAL, PAID, OVERDUE or WAIVED | Worked out when read. See the ledger rules in this file |
| `paidAt` | string, ISO 8601 date-time in UTC, or null | Date of the payment that completed the fee |
| `createdAt` | string, ISO 8601 date-time in UTC | When the fee was created |
| `memberId` | string, UUID | Membership id |
| `member` | object | Who owes the fee |
| `member.name` | string, or null | Name |
| `member.phone` | string, E.164, or null | Full number for ACTIVE and INVITED people only |
| `member.phoneMasked` | string, or null | Masked number |
| `member.status` | string: ACTIVE, INVITED or REMOVED | Membership status |
| `payments` | array of objects | Every ledger entry, oldest payment date first |
| `payments[].paymentId` | string, UUID | Ledger entry id |
| `payments[].receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `payments[].kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `payments[].amount` | number | Rupees; negative for a reversal |
| `payments[].method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `payments[].paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `payments[].note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `payments[].reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `payments[].reversed` | boolean | true for a payment that was cancelled later |
| `payments[].recordedById` | string, UUID | User who recorded it |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A rule is broken. Here the amount differs from the plan price and amountReason is missing |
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
| 404 Not Found | `PLAN_NOT_FOUND` | No plan with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `FEE_PERIOD_OVERLAP` | The member already has a fee covering some of these days (waived fees do not count) |
| 409 Conflict | `MEMBER_NOT_BILLABLE` | The member is not active or invited |
| 409 Conflict | `PLAN_INACTIVE` | The plan was deactivated |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "amountReason", "message": "Give a reason when the amount differs from the plan price."}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/fees", "timestamp": "2026-12-13T16:17:40.046Z", "requestId": "29647993-d698-4589-bc50-fcdbc9297de1"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/fees", "timestamp": "2026-12-13T16:17:35.784Z", "requestId": "7bf01507-ea2d-4d91-9dbb-1f16c65ad1b2"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/fees", "timestamp": "2026-12-13T16:17:35.785Z", "requestId": "4afa6967-1dc9-45ba-8495-b1c879809942"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/fees", "timestamp": "2026-12-13T16:17:35.787Z", "requestId": "efac9c2f-729d-470b-93ae-69d67dea4b33"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/fees", "timestamp": "2026-12-13T16:17:35.790Z", "requestId": "26f798c0-0bf2-4527-aba4-24fe6d5bb603"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/fees", "timestamp": "2026-12-13T16:17:35.793Z", "requestId": "683b6b74-a7a7-41a8-ac73-cca79e3f360f"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/fees", "timestamp": "2026-12-13T16:17:35.797Z", "requestId": "2f292793-728f-4b82-9f92-7f6720f5eb71"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/fees", "timestamp": "2026-12-13T16:17:35.801Z", "requestId": "35a21bf9-4283-47a7-80fb-cd7bb7876538"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000/fees", "timestamp": "2026-12-13T16:17:47.158Z", "requestId": "1e945d50-2f8d-4fb8-b370-c24d933327bd"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/members/00000000-0000-4000-8000-000000000000/fees", "timestamp": "2026-12-13T16:17:47.177Z", "requestId": "48ccaf25-9bae-4b7a-8d11-1ae828efd7da"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/members/00000000-0000-4000-8000-000000000000/fees", "timestamp": "2026-12-13T16:17:47.184Z", "requestId": "e5652d09-9627-488f-897f-3544080f61b4"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBER_NOT_FOUND", "message": "Member not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/00000000-0000-4000-8000-000000000000/fees", "timestamp": "2026-12-13T16:17:40.131Z", "requestId": "b710582e-86b3-49e0-95a7-4440222df5e4"}
{"statusCode": 404, "error": "Not Found", "code": "PLAN_NOT_FOUND", "message": "Plan not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/fees", "timestamp": "2026-12-13T16:17:40.163Z", "requestId": "fbe8ec3c-81b4-47ee-a1bc-3226deda6f96"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000/fees", "timestamp": "2026-12-13T16:17:47.153Z", "requestId": "58245fc1-a9ce-4720-bee3-ddd061338bc0"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_PERIOD_OVERLAP", "message": "This member already has a fee that covers some of these days.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/fees", "timestamp": "2026-12-13T16:17:40.117Z", "requestId": "bdf29164-04e6-4d55-b68e-8138ee5766fb"}
{"statusCode": 409, "error": "Conflict", "code": "MEMBER_NOT_BILLABLE", "message": "Fees can only be assigned to active or invited members. Pending requests must be approved first, and removed members get no new cycles.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/18066ba0-2711-438c-bbe0-2820010683c7/fees", "timestamp": "2026-12-13T16:17:40.146Z", "requestId": "ee070a42-0d7f-476f-8efa-4aec1833265c"}
{"statusCode": 409, "error": "Conflict", "code": "PLAN_INACTIVE", "message": "This plan is no longer active.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/fees", "timestamp": "2026-12-13T16:17:40.178Z", "requestId": "d4baab1a-3356-48d6-b045-407f1ec4d0d4"}
```

## GET /gyms/{gymId}/fees: List fees

- **Method and path:** `GET /api/v1/gyms/{gymId}/fees`
- **Access:** Owner of the gym.
- **What it does:** Earliest due date first. Works in read-only and suspended gyms.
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
| `status` | string | No | all | `PENDING`, `PARTIAL`, `PAID`, `OVERDUE` or `WAIVED`; any case |
| `memberId` | string, UUID | No | all members | One member |
| `dueFrom` | string, YYYY-MM-DD | No | none | First due date |
| `dueTo` | string, YYYY-MM-DD | No | none | Last due date; not before dueFrom |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees?status=OVERDUE&dueFrom=2026-11-13&dueTo=2027-01-12&limit=10 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "feeId": "81505ae3-e317-41e0-9827-31774620ee80",
      "plan": {
        "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
        "name": "Monthly"
      },
      "periodStart": "2026-12-03",
      "periodEnd": "2027-01-01",
      "dueDate": "2026-12-07",
      "amount": 1000,
      "amountPaid": 400,
      "balance": 600,
      "waivedAmount": 0,
      "status": "OVERDUE",
      "paidAt": null,
      "createdAt": "2026-12-13T16:17:40.075Z",
      "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
      "member": {
        "name": "Rohan Verma",
        "avatarUrl": null,
        "phone": "+919876543211",
        "phoneMasked": "+91******3211",
        "status": "ACTIVE"
      }
    }
  ],
  "nextCursor": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].feeId` | string, UUID | Fee id |
| `items[].plan` | object, or null | The plan the fee was created from |
| `items[].plan.planId` | string, UUID | Plan id |
| `items[].plan.name` | string | Current name of the plan |
| `items[].periodStart` | string, YYYY-MM-DD (IST calendar day) | First day covered |
| `items[].periodEnd` | string, YYYY-MM-DD (IST calendar day) | Last day covered: periodStart + durationDays - 1 |
| `items[].dueDate` | string, YYYY-MM-DD (IST calendar day) | Last day to pay without being overdue |
| `items[].amount` | number | Rupees charged |
| `items[].amountPaid` | number | Rupees paid so far, after reversals |
| `items[].balance` | number | Rupees still owed; 0 when waived |
| `items[].waivedAmount` | number | Rupees forgiven |
| `items[].status` | string: PENDING, PARTIAL, PAID, OVERDUE or WAIVED | Worked out when read. See the ledger rules in this file |
| `items[].paidAt` | string, ISO 8601 date-time in UTC, or null | Date of the payment that completed the fee |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | When the fee was created |
| `items[].memberId` | string, UUID | Membership id |
| `items[].member` | object | Who owes the fee |
| `items[].member.name` | string, or null | Name |
| `items[].member.phone` | string, E.164, or null | Full number for ACTIVE and INVITED people only |
| `items[].member.phoneMasked` | string, or null | Masked number |
| `items[].member.status` | string: ACTIVE, INVITED or REMOVED | Membership status |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A filter, limit or cursor breaks a rule, or dueTo is before dueFrom |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "status", "message": "Invalid option: expected one of \"PENDING\"|\"PARTIAL\"|\"PAID\"|\"OVERDUE\"|\"WAIVED\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees", "timestamp": "2026-12-13T16:17:40.534Z", "requestId": "7bc9758d-8b2d-441c-8063-e19b6ccafc6f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees", "timestamp": "2026-12-13T16:17:35.802Z", "requestId": "6ac5ced8-ac38-41dc-89b9-4168deae02ae"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees", "timestamp": "2026-12-13T16:17:35.803Z", "requestId": "a49e8a88-e12e-4fed-9a7a-a12da9a15552"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees", "timestamp": "2026-12-13T16:17:35.806Z", "requestId": "31fcc391-9c29-4a5b-8cf7-a424d3c7cc65"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees", "timestamp": "2026-12-13T16:17:35.808Z", "requestId": "b699386b-c8aa-4484-bc4a-57d7784c6938"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees", "timestamp": "2026-12-13T16:17:35.812Z", "requestId": "6fda9fec-d3e8-4d2f-b549-9bf283670c35"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees", "timestamp": "2026-12-13T16:17:35.815Z", "requestId": "1665428e-888a-4ac0-a941-c0ecd19ac5b3"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees", "timestamp": "2026-12-13T16:17:35.819Z", "requestId": "ab583fb9-a731-4713-940e-52f2001d40fe"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees", "timestamp": "2026-12-13T16:17:47.195Z", "requestId": "75781c1e-4ceb-40ee-a452-87b4c9bd1581"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees", "timestamp": "2026-12-13T16:17:47.188Z", "requestId": "bc54055b-557a-432c-9c62-2a92d27eff6e"}
```

## GET /gyms/{gymId}/fees/{feeId}: One fee with its payments

- **Method and path:** `GET /api/v1/gyms/{gymId}/fees/{feeId}`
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
| `feeId` | string, UUID | Yes | Fee id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "feeId": "81505ae3-e317-41e0-9827-31774620ee80",
  "plan": {
    "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
    "name": "Monthly"
  },
  "periodStart": "2026-12-03",
  "periodEnd": "2027-01-01",
  "dueDate": "2026-12-07",
  "amount": 1000,
  "amountPaid": 400,
  "balance": 600,
  "waivedAmount": 0,
  "status": "OVERDUE",
  "paidAt": null,
  "createdAt": "2026-12-13T16:17:40.075Z",
  "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
  "member": {
    "name": "Rohan Verma",
    "avatarUrl": null,
    "phone": "+919876543211",
    "phoneMasked": "+91******3211",
    "status": "ACTIVE"
  },
  "payments": [
    {
      "paymentId": "3780a91a-c144-4309-991f-7c4c3ae6238b",
      "receiptNo": "R-000001",
      "kind": "PAYMENT",
      "amount": 400,
      "method": "UPI",
      "paidAt": "2026-12-12T00:00:00.000Z",
      "note": "First part",
      "reversesReceiptNo": null,
      "reversed": false,
      "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
    },
    {
      "paymentId": "dee244f6-1155-4c4a-abb1-8ac3a0b39274",
      "receiptNo": "R-000002",
      "kind": "PAYMENT",
      "amount": 200,
      "method": "CASH",
      "paidAt": "2026-12-13T16:17:40.329Z",
      "note": null,
      "reversesReceiptNo": null,
      "reversed": true,
      "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
    },
    {
      "paymentId": "831c1e01-4974-4a7d-90a5-17256d4667f6",
      "receiptNo": "X-000001",
      "kind": "REVERSAL",
      "amount": -200,
      "method": "CASH",
      "paidAt": "2026-12-13T16:17:40.377Z",
      "note": "REVERSAL OF R-000002: Entered the wrong amount",
      "reversesReceiptNo": "R-000002",
      "reversed": false,
      "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `feeId` | string, UUID | Fee id |
| `plan` | object, or null | The plan the fee was created from |
| `plan.planId` | string, UUID | Plan id |
| `plan.name` | string | Current name of the plan |
| `periodStart` | string, YYYY-MM-DD (IST calendar day) | First day covered |
| `periodEnd` | string, YYYY-MM-DD (IST calendar day) | Last day covered: periodStart + durationDays - 1 |
| `dueDate` | string, YYYY-MM-DD (IST calendar day) | Last day to pay without being overdue |
| `amount` | number | Rupees charged |
| `amountPaid` | number | Rupees paid so far, after reversals |
| `balance` | number | Rupees still owed; 0 when waived |
| `waivedAmount` | number | Rupees forgiven |
| `status` | string: PENDING, PARTIAL, PAID, OVERDUE or WAIVED | Worked out when read. See the ledger rules in this file |
| `paidAt` | string, ISO 8601 date-time in UTC, or null | Date of the payment that completed the fee |
| `createdAt` | string, ISO 8601 date-time in UTC | When the fee was created |
| `memberId` | string, UUID | Membership id |
| `member` | object | Who owes the fee |
| `member.name` | string, or null | Name |
| `member.phone` | string, E.164, or null | Full number for ACTIVE and INVITED people only |
| `member.phoneMasked` | string, or null | Masked number |
| `member.status` | string: ACTIVE, INVITED or REMOVED | Membership status |
| `payments` | array of objects | Every ledger entry, oldest payment date first |
| `payments[].paymentId` | string, UUID | Ledger entry id |
| `payments[].receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `payments[].kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `payments[].amount` | number | Rupees; negative for a reversal |
| `payments[].method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `payments[].paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `payments[].note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `payments[].reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `payments[].reversed` | boolean | true for a payment that was cancelled later |
| `payments[].recordedById` | string, UUID | User who recorded it |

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
| 404 Not Found | `FEE_NOT_FOUND` | No fee with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20", "timestamp": "2026-12-13T16:17:35.820Z", "requestId": "84ea8c78-a155-4d2a-96f3-0aa01540230d"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20", "timestamp": "2026-12-13T16:17:35.821Z", "requestId": "dad289df-82ae-44f6-b6b3-7401395193c1"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20", "timestamp": "2026-12-13T16:17:35.823Z", "requestId": "c91398dc-9ea0-4f2f-998d-9e37dca74421"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20", "timestamp": "2026-12-13T16:17:35.826Z", "requestId": "918c80a3-c423-49a8-b349-a055de51d2c6"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20", "timestamp": "2026-12-13T16:17:35.829Z", "requestId": "ed172e7d-24ec-4562-ad7f-34a447ad4d09"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20", "timestamp": "2026-12-13T16:17:35.833Z", "requestId": "e350340b-0fde-42b5-ae42-008bcabd1a02"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20", "timestamp": "2026-12-13T16:17:35.836Z", "requestId": "c101b4f2-0cdf-4598-9a1c-b310267eb3aa"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.238Z", "requestId": "676144df-0f70-481f-b5c3-ca07e1827b71"}
{"statusCode": 404, "error": "Not Found", "code": "FEE_NOT_FOUND", "message": "Fee not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:40.504Z", "requestId": "2a60bd94-59b5-4e34-bb52-6a1b5329bff5"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.233Z", "requestId": "6ba09f02-b3ac-476e-b4f9-1332169b91ec"}
```

## POST /gyms/{gymId}/fees/{feeId}/payments: Record a payment

- **Method and path:** `POST /api/v1/gyms/{gymId}/fees/{feeId}/payments`
- **Access:** Owner of the gym.
- **What it does:** Part payments are allowed, more than the balance is not. CALFIT records money the gym received; it does not collect it. Works for fees of removed members too. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates a ledger entry with the next `R-` number, updates the fee and writes `fee.payment_recorded`.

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
| `feeId` | string, UUID | Yes | Fee id |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `amount` | number | Yes | none | Rupees, 1 to 1000000, at most 2 decimals, not more than the balance |
| `method` | string | Yes | none | `CASH`, `UPI`, `CARD`, `BANK_TRANSFER` or `OTHER` |
| `paidAt` | string, date or date-time with a time zone | No | now | `2026-12-12` or `2026-12-12T10:30:00+05:30`; up to 30 days ago; not in the future (5 minutes of clock difference allowed) |
| `note` | string | No | null | At most 200 characters; one line |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "amount": 400,
  "method": "UPI",
  "paidAt": "2026-12-12",
  "note": "First part"
}
```

**Success response:** `201 Created`

```json
{
  "payment": {
    "paymentId": "3780a91a-c144-4309-991f-7c4c3ae6238b",
    "receiptNo": "R-000001",
    "kind": "PAYMENT",
    "amount": 400,
    "method": "UPI",
    "paidAt": "2026-12-12T00:00:00.000Z",
    "note": "First part",
    "reversesReceiptNo": null,
    "reversed": false,
    "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
  },
  "fee": {
    "feeId": "81505ae3-e317-41e0-9827-31774620ee80",
    "plan": {
      "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
      "name": "Monthly"
    },
    "periodStart": "2026-12-03",
    "periodEnd": "2027-01-01",
    "dueDate": "2026-12-07",
    "amount": 1000,
    "amountPaid": 400,
    "balance": 600,
    "waivedAmount": 0,
    "status": "OVERDUE",
    "paidAt": null,
    "createdAt": "2026-12-13T16:17:40.075Z",
    "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
    "member": {
      "name": "Rohan Verma",
      "avatarUrl": null,
      "phone": "+919876543211",
      "phoneMasked": "+91******3211",
      "status": "ACTIVE"
    },
    "payments": [
      {
        "paymentId": "3780a91a-c144-4309-991f-7c4c3ae6238b",
        "receiptNo": "R-000001",
        "kind": "PAYMENT",
        "amount": 400,
        "method": "UPI",
        "paidAt": "2026-12-12T00:00:00.000Z",
        "note": "First part",
        "reversesReceiptNo": null,
        "reversed": false,
        "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
      }
    ]
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `payment` | object | The new ledger entry |
| `payment.paymentId` | string, UUID | Ledger entry id |
| `payment.receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `payment.kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `payment.amount` | number | Rupees; negative for a reversal |
| `payment.method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `payment.paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `payment.note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `payment.reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `payment.reversed` | boolean | true for a payment that was cancelled later |
| `payment.recordedById` | string, UUID | User who recorded it |
| `fee` | object | The fee after the change |
| `fee.feeId` | string, UUID | Fee id |
| `fee.plan` | object, or null | The plan the fee was created from |
| `fee.plan.planId` | string, UUID | Plan id |
| `fee.plan.name` | string | Current name of the plan |
| `fee.periodStart` | string, YYYY-MM-DD (IST calendar day) | First day covered |
| `fee.periodEnd` | string, YYYY-MM-DD (IST calendar day) | Last day covered: periodStart + durationDays - 1 |
| `fee.dueDate` | string, YYYY-MM-DD (IST calendar day) | Last day to pay without being overdue |
| `fee.amount` | number | Rupees charged |
| `fee.amountPaid` | number | Rupees paid so far, after reversals |
| `fee.balance` | number | Rupees still owed; 0 when waived |
| `fee.waivedAmount` | number | Rupees forgiven |
| `fee.status` | string: PENDING, PARTIAL, PAID, OVERDUE or WAIVED | Worked out when read. See the ledger rules in this file |
| `fee.paidAt` | string, ISO 8601 date-time in UTC, or null | Date of the payment that completed the fee |
| `fee.createdAt` | string, ISO 8601 date-time in UTC | When the fee was created |
| `fee.memberId` | string, UUID | Membership id |
| `fee.member` | object | Who owes the fee |
| `fee.member.name` | string, or null | Name |
| `fee.member.phone` | string, E.164, or null | Full number for ACTIVE and INVITED people only |
| `fee.member.phoneMasked` | string, or null | Masked number |
| `fee.member.status` | string: ACTIVE, INVITED or REMOVED | Membership status |
| `fee.payments` | array of objects | Every ledger entry, oldest payment date first |
| `fee.payments[].paymentId` | string, UUID | Ledger entry id |
| `fee.payments[].receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `fee.payments[].kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `fee.payments[].amount` | number | Rupees; negative for a reversal |
| `fee.payments[].method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `fee.payments[].paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `fee.payments[].note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `fee.payments[].reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `fee.payments[].reversed` | boolean | true for a payment that was cancelled later |
| `fee.payments[].recordedById` | string, UUID | User who recorded it |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A rule is broken, or paidAt is in the future or over 30 days ago |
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
| 404 Not Found | `FEE_NOT_FOUND` | No fee with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `PAYMENT_EXCEEDS_BALANCE` | The amount is more than the balance |
| 409 Conflict | `FEE_WAIVED` | The fee was waived |
| 409 Conflict | `FEE_ALREADY_PAID` | Nothing is owed |
| 409 Conflict | `FEE_CHANGED` | Two requests changed the fee at the same moment † |
| 409 Conflict | `RECEIPT_NUMBER_BUSY` | 5 attempts to take the next receipt number lost a race † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "amount", "message": "Amounts can have at most 2 decimal places"}, {"field": "method", "message": "Invalid option: expected one of \"CASH\"|\"UPI\"|\"CARD\"|\"BANK_TRANSFER\"|\"OTHER\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments", "timestamp": "2026-12-13T16:17:40.255Z", "requestId": "c4ac2824-78bb-4a46-b9af-8204dbe00eaf"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments", "timestamp": "2026-12-13T16:17:35.837Z", "requestId": "2b3c3711-0486-41a6-9ac5-16536f2c2bdd"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments", "timestamp": "2026-12-13T16:17:35.839Z", "requestId": "b6142f17-0a8f-4f63-8155-5c24e42941fc"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments", "timestamp": "2026-12-13T16:17:35.841Z", "requestId": "3cb2bddf-956d-4211-b3ab-a54bb456b1eb"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments", "timestamp": "2026-12-13T16:17:35.844Z", "requestId": "6a8ee348-2b0e-4796-a92b-b06320bdd224"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments", "timestamp": "2026-12-13T16:17:35.847Z", "requestId": "07562a6e-e864-4b74-ba28-b4692ced217a"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments", "timestamp": "2026-12-13T16:17:35.851Z", "requestId": "4576f4bd-81d3-4311-a79d-2d9a5c8dfaf9"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments", "timestamp": "2026-12-13T16:17:35.854Z", "requestId": "1156cce2-41de-410c-b1e4-811d482ad39d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000/payments", "timestamp": "2026-12-13T16:17:47.282Z", "requestId": "a8582327-7c55-4ac8-b8f9-4a99f1d08da1"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/fees/00000000-0000-4000-8000-000000000000/payments", "timestamp": "2026-12-13T16:17:47.302Z", "requestId": "74701425-7e43-469f-962c-02b1cb62ac31"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/fees/00000000-0000-4000-8000-000000000000/payments", "timestamp": "2026-12-13T16:17:47.308Z", "requestId": "ec2c0187-bbee-45b0-9010-9a4d7485271a"}
{"statusCode": 404, "error": "Not Found", "code": "FEE_NOT_FOUND", "message": "Fee not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/00000000-0000-4000-8000-000000000000/payments", "timestamp": "2026-12-13T16:17:40.317Z", "requestId": "98c5039d-eded-41e8-b284-87d7c1d36fda"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000/payments", "timestamp": "2026-12-13T16:17:47.274Z", "requestId": "5a8dd0e3-ea79-427e-bbbd-aac68f142c89"}
{"statusCode": 409, "error": "Conflict", "code": "PAYMENT_EXCEEDS_BALANCE", "message": "The payment is more than the balance of Rs 600.00.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments", "timestamp": "2026-12-13T16:17:40.304Z", "requestId": "b5ebe325-9607-422c-ac62-089a969d8dfa"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_WAIVED", "message": "This fee was waived and cannot take payments.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/831f3b35-a450-4032-b20d-9995fe8332ca/payments", "timestamp": "2026-12-13T16:17:40.639Z", "requestId": "aeca275a-95c4-4b5a-8f79-c860b669892d"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_ALREADY_PAID", "message": "This fee is already fully paid.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/1943b7c2-5023-47ab-aa9a-cee011a6d6a2/payments", "timestamp": "2026-12-13T16:17:40.695Z", "requestId": "7db26852-809e-4843-8ea6-32ccea581aa4"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_CHANGED", "message": "This fee was just changed by another request. Refresh and try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/payments", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
{"statusCode": 409, "error": "Conflict", "code": "RECEIPT_NUMBER_BUSY", "message": "Could not allocate a receipt number. Please try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/payments", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## POST /gyms/{gymId}/fees/{feeId}/payments/{paymentId}/reverse: Reverse a payment

- **Method and path:** `POST /api/v1/gyms/{gymId}/fees/{feeId}/payments/{paymentId}/reverse`
- **Access:** Owner of the gym.
- **What it does:** Payments are never edited or deleted. A mistake is cancelled with a negative entry that has its own receipt number. A payment can be reversed once. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates a negative ledger entry with the next `X-` number, lowers the amount paid and writes `fee.payment_reversed`.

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
| `feeId` | string, UUID | Yes | Fee id |
| `paymentId` | string, UUID | Yes | Payment id on this fee |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `reason` | string | Yes | none | 3 to 200 characters after trimming; one line |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments/dee244f6-1155-4c4a-abb1-8ac3a0b39274/reverse HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "reason": "Entered the wrong amount"
}
```

**Success response:** `201 Created`

```json
{
  "payment": {
    "paymentId": "831c1e01-4974-4a7d-90a5-17256d4667f6",
    "receiptNo": "X-000001",
    "kind": "REVERSAL",
    "amount": -200,
    "method": "CASH",
    "paidAt": "2026-12-13T16:17:40.377Z",
    "note": "REVERSAL OF R-000002: Entered the wrong amount",
    "reversesReceiptNo": "R-000002",
    "reversed": false,
    "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
  },
  "fee": {
    "feeId": "81505ae3-e317-41e0-9827-31774620ee80",
    "plan": {
      "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
      "name": "Monthly"
    },
    "periodStart": "2026-12-03",
    "periodEnd": "2027-01-01",
    "dueDate": "2026-12-07",
    "amount": 1000,
    "amountPaid": 400,
    "balance": 600,
    "waivedAmount": 0,
    "status": "OVERDUE",
    "paidAt": null,
    "createdAt": "2026-12-13T16:17:40.075Z",
    "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
    "member": {
      "name": "Rohan Verma",
      "avatarUrl": null,
      "phone": "+919876543211",
      "phoneMasked": "+91******3211",
      "status": "ACTIVE"
    },
    "payments": [
      {
        "paymentId": "3780a91a-c144-4309-991f-7c4c3ae6238b",
        "receiptNo": "R-000001",
        "kind": "PAYMENT",
        "amount": 400,
        "method": "UPI",
        "paidAt": "2026-12-12T00:00:00.000Z",
        "note": "First part",
        "reversesReceiptNo": null,
        "reversed": false,
        "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
      },
      {
        "paymentId": "dee244f6-1155-4c4a-abb1-8ac3a0b39274",
        "receiptNo": "R-000002",
        "kind": "PAYMENT",
        "amount": 200,
        "method": "CASH",
        "paidAt": "2026-12-13T16:17:40.329Z",
        "note": null,
        "reversesReceiptNo": null,
        "reversed": true,
        "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
      },
      {
        "paymentId": "831c1e01-4974-4a7d-90a5-17256d4667f6",
        "receiptNo": "X-000001",
        "kind": "REVERSAL",
        "amount": -200,
        "method": "CASH",
        "paidAt": "2026-12-13T16:17:40.377Z",
        "note": "REVERSAL OF R-000002: Entered the wrong amount",
        "reversesReceiptNo": "R-000002",
        "reversed": false,
        "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
      }
    ]
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `payment` | object | The new ledger entry |
| `payment.paymentId` | string, UUID | Ledger entry id |
| `payment.receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `payment.kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `payment.amount` | number | Rupees; negative for a reversal |
| `payment.method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `payment.paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `payment.note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `payment.reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `payment.reversed` | boolean | true for a payment that was cancelled later |
| `payment.recordedById` | string, UUID | User who recorded it |
| `fee` | object | The fee after the change |
| `fee.feeId` | string, UUID | Fee id |
| `fee.plan` | object, or null | The plan the fee was created from |
| `fee.plan.planId` | string, UUID | Plan id |
| `fee.plan.name` | string | Current name of the plan |
| `fee.periodStart` | string, YYYY-MM-DD (IST calendar day) | First day covered |
| `fee.periodEnd` | string, YYYY-MM-DD (IST calendar day) | Last day covered: periodStart + durationDays - 1 |
| `fee.dueDate` | string, YYYY-MM-DD (IST calendar day) | Last day to pay without being overdue |
| `fee.amount` | number | Rupees charged |
| `fee.amountPaid` | number | Rupees paid so far, after reversals |
| `fee.balance` | number | Rupees still owed; 0 when waived |
| `fee.waivedAmount` | number | Rupees forgiven |
| `fee.status` | string: PENDING, PARTIAL, PAID, OVERDUE or WAIVED | Worked out when read. See the ledger rules in this file |
| `fee.paidAt` | string, ISO 8601 date-time in UTC, or null | Date of the payment that completed the fee |
| `fee.createdAt` | string, ISO 8601 date-time in UTC | When the fee was created |
| `fee.memberId` | string, UUID | Membership id |
| `fee.member` | object | Who owes the fee |
| `fee.member.name` | string, or null | Name |
| `fee.member.phone` | string, E.164, or null | Full number for ACTIVE and INVITED people only |
| `fee.member.phoneMasked` | string, or null | Masked number |
| `fee.member.status` | string: ACTIVE, INVITED or REMOVED | Membership status |
| `fee.payments` | array of objects | Every ledger entry, oldest payment date first |
| `fee.payments[].paymentId` | string, UUID | Ledger entry id |
| `fee.payments[].receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `fee.payments[].kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `fee.payments[].amount` | number | Rupees; negative for a reversal |
| `fee.payments[].method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `fee.payments[].paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `fee.payments[].note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `fee.payments[].reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `fee.payments[].reversed` | boolean | true for a payment that was cancelled later |
| `fee.payments[].recordedById` | string, UUID | User who recorded it |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | The reason is not 3 to 200 characters |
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
| 404 Not Found | `PAYMENT_NOT_FOUND` | No payment with this id on this fee |
| 404 Not Found | `FEE_NOT_FOUND` | No fee with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `PAYMENT_ALREADY_REVERSED` | The payment was reversed before |
| 409 Conflict | `PAYMENT_NOT_REVERSIBLE` | The entry is itself a reversal, or the fee total no longer allows it |
| 409 Conflict | `FEE_WAIVED` | The fee was waived |
| 409 Conflict | `FEE_CHANGED` | Two requests changed the fee at the same moment † |
| 409 Conflict | `RECEIPT_NUMBER_BUSY` | 5 attempts to take the next receipt number lost a race † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "reason", "message": "Give a short reason (at least 3 characters)"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments/dee244f6-1155-4c4a-abb1-8ac3a0b39274/reverse", "timestamp": "2026-12-13T16:17:40.354Z", "requestId": "2dbb6548-d162-47a7-99a5-12e6a170d94f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments/5d2f1c3e-8a9b-4c7d-9e0f-1a2b3c4d5e6f/reverse", "timestamp": "2026-12-13T16:17:35.856Z", "requestId": "17160701-2120-4967-b729-82ee6486fa52"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments/5d2f1c3e-8a9b-4c7d-9e0f-1a2b3c4d5e6f/reverse", "timestamp": "2026-12-13T16:17:35.857Z", "requestId": "e860413f-26f1-4fd3-a28b-8ece86bda14c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments/5d2f1c3e-8a9b-4c7d-9e0f-1a2b3c4d5e6f/reverse", "timestamp": "2026-12-13T16:17:35.859Z", "requestId": "875c02f1-4a26-499b-8aa7-9e46bc8eb77d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments/5d2f1c3e-8a9b-4c7d-9e0f-1a2b3c4d5e6f/reverse", "timestamp": "2026-12-13T16:17:35.862Z", "requestId": "2900d282-94df-4c14-8c16-ba5014f1ef06"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments/5d2f1c3e-8a9b-4c7d-9e0f-1a2b3c4d5e6f/reverse", "timestamp": "2026-12-13T16:17:35.866Z", "requestId": "5cb878f3-6831-420d-92ff-e246d5ffd308"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments/5d2f1c3e-8a9b-4c7d-9e0f-1a2b3c4d5e6f/reverse", "timestamp": "2026-12-13T16:17:35.869Z", "requestId": "dc855245-cf88-4084-b01a-0682613a407b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/payments/5d2f1c3e-8a9b-4c7d-9e0f-1a2b3c4d5e6f/reverse", "timestamp": "2026-12-13T16:17:35.873Z", "requestId": "1db47c06-0802-4309-ac63-d00eebcb6606"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000/payments/00000000-0000-4000-8000-000000000000/reverse", "timestamp": "2026-12-13T16:17:47.318Z", "requestId": "d2434630-b0b9-4759-a5b8-c40922bf0659"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/fees/00000000-0000-4000-8000-000000000000/payments/00000000-0000-4000-8000-000000000000/reverse", "timestamp": "2026-12-13T16:17:47.335Z", "requestId": "baa196d0-cbd4-4703-8029-c543864d505a"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/fees/00000000-0000-4000-8000-000000000000/payments/00000000-0000-4000-8000-000000000000/reverse", "timestamp": "2026-12-13T16:17:47.341Z", "requestId": "e25f3d8e-f2a8-4bf1-bf14-99a40b016bea"}
{"statusCode": 404, "error": "Not Found", "code": "PAYMENT_NOT_FOUND", "message": "Payment not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments/00000000-0000-4000-8000-000000000000/reverse", "timestamp": "2026-12-13T16:17:40.454Z", "requestId": "c5c833ed-0e5e-4b43-acba-51cbb37c9e54"}
{"statusCode": 404, "error": "Not Found", "code": "FEE_NOT_FOUND", "message": "Fee not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/00000000-0000-4000-8000-000000000000/payments/00000000-0000-4000-8000-000000000000/reverse", "timestamp": "2026-12-13T16:17:40.473Z", "requestId": "a9b981aa-9d7f-418c-9d6a-a9d845f51d37"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000/payments/00000000-0000-4000-8000-000000000000/reverse", "timestamp": "2026-12-13T16:17:47.313Z", "requestId": "8e3e20fa-24d7-4b2d-9668-8741b5ec9653"}
{"statusCode": 409, "error": "Conflict", "code": "PAYMENT_ALREADY_REVERSED", "message": "This payment has already been reversed.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments/dee244f6-1155-4c4a-abb1-8ac3a0b39274/reverse", "timestamp": "2026-12-13T16:17:40.414Z", "requestId": "27c8952b-6215-4667-b351-cc472ed37518"}
{"statusCode": 409, "error": "Conflict", "code": "PAYMENT_NOT_REVERSIBLE", "message": "Only payments can be reversed, not reversal entries.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/81505ae3-e317-41e0-9827-31774620ee80/payments/831c1e01-4974-4a7d-90a5-17256d4667f6/reverse", "timestamp": "2026-12-13T16:17:40.433Z", "requestId": "d119fcf5-4b2d-432a-b72e-3427f5c54ae7"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_WAIVED", "message": "Waived fees cannot be changed.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/831f3b35-a450-4032-b20d-9995fe8332ca/payments/c29ae31b-ad43-472d-89ca-d12a8c5de457/reverse", "timestamp": "2026-12-13T16:17:40.653Z", "requestId": "0c4b08d2-b388-4e02-aed6-81b011cc1ae5"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_CHANGED", "message": "This fee was just changed by another request. Refresh and try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/payments/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reverse", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
{"statusCode": 409, "error": "Conflict", "code": "RECEIPT_NUMBER_BUSY", "message": "Could not allocate a receipt number. Please try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/payments/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reverse", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## POST /gyms/{gymId}/fees/{feeId}/waive: Waive the balance

- **Method and path:** `POST /api/v1/gyms/{gymId}/fees/{feeId}/waive`
- **Access:** Owner of the gym.
- **What it does:** Forgives what is still owed. Final: the fee takes no more payments and cannot change. The period can then be given again. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Sets the fee WAIVED and writes `fee.waived` with the amount and reason.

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
| `feeId` | string, UUID | Yes | Fee id |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `reason` | string | Yes | none | 3 to 200 characters after trimming; one line |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/831f3b35-a450-4032-b20d-9995fe8332ca/waive HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "reason": "Member injured"
}
```

**Success response:** `200 OK`

```json
{
  "feeId": "831f3b35-a450-4032-b20d-9995fe8332ca",
  "plan": {
    "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
    "name": "Monthly"
  },
  "periodStart": "2026-12-16",
  "periodEnd": "2027-01-14",
  "dueDate": "2026-12-16",
  "amount": 1200,
  "amountPaid": 200,
  "balance": 0,
  "waivedAmount": 1000,
  "status": "WAIVED",
  "paidAt": null,
  "createdAt": "2026-12-13T16:17:40.234Z",
  "memberId": "b22f7085-7563-4a60-84ef-70edcfb12194",
  "member": {
    "name": "Priya Iyer",
    "avatarUrl": null,
    "phone": "+919876543215",
    "phoneMasked": "+91******3215",
    "status": "INVITED"
  },
  "payments": [
    {
      "paymentId": "c29ae31b-ad43-472d-89ca-d12a8c5de457",
      "receiptNo": "R-000003",
      "kind": "PAYMENT",
      "amount": 200,
      "method": "CARD",
      "paidAt": "2026-12-13T16:17:40.554Z",
      "note": null,
      "reversesReceiptNo": null,
      "reversed": false,
      "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `feeId` | string, UUID | Fee id |
| `plan` | object, or null | The plan the fee was created from |
| `plan.planId` | string, UUID | Plan id |
| `plan.name` | string | Current name of the plan |
| `periodStart` | string, YYYY-MM-DD (IST calendar day) | First day covered |
| `periodEnd` | string, YYYY-MM-DD (IST calendar day) | Last day covered: periodStart + durationDays - 1 |
| `dueDate` | string, YYYY-MM-DD (IST calendar day) | Last day to pay without being overdue |
| `amount` | number | Rupees charged |
| `amountPaid` | number | Rupees paid so far, after reversals |
| `balance` | number | Rupees still owed; 0 when waived |
| `waivedAmount` | number | Rupees forgiven |
| `status` | string: PENDING, PARTIAL, PAID, OVERDUE or WAIVED | Worked out when read. See the ledger rules in this file |
| `paidAt` | string, ISO 8601 date-time in UTC, or null | Date of the payment that completed the fee |
| `createdAt` | string, ISO 8601 date-time in UTC | When the fee was created |
| `memberId` | string, UUID | Membership id |
| `member` | object | Who owes the fee |
| `member.name` | string, or null | Name |
| `member.phone` | string, E.164, or null | Full number for ACTIVE and INVITED people only |
| `member.phoneMasked` | string, or null | Masked number |
| `member.status` | string: ACTIVE, INVITED or REMOVED | Membership status |
| `payments` | array of objects | Every ledger entry, oldest payment date first |
| `payments[].paymentId` | string, UUID | Ledger entry id |
| `payments[].receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `payments[].kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `payments[].amount` | number | Rupees; negative for a reversal |
| `payments[].method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `payments[].paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `payments[].note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `payments[].reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `payments[].reversed` | boolean | true for a payment that was cancelled later |
| `payments[].recordedById` | string, UUID | User who recorded it |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | The reason is not 3 to 200 characters |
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
| 404 Not Found | `FEE_NOT_FOUND` | No fee with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `FEE_ALREADY_WAIVED` | The fee was waived before |
| 409 Conflict | `FEE_ALREADY_PAID` | Nothing is owed |
| 409 Conflict | `FEE_CHANGED` | Two requests changed the fee at the same moment † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "reason", "message": "Give a short reason (at least 3 characters)"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/831f3b35-a450-4032-b20d-9995fe8332ca/waive", "timestamp": "2026-12-13T16:17:40.541Z", "requestId": "5252b0b2-f5ad-45ac-9bb1-f8b92dccf4c4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/waive", "timestamp": "2026-12-13T16:17:35.875Z", "requestId": "4972a4ca-b5ef-4173-9230-e54bf20b3755"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/waive", "timestamp": "2026-12-13T16:17:35.876Z", "requestId": "af071ae4-3c28-4634-bbf6-bbf11921f325"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/waive", "timestamp": "2026-12-13T16:17:35.878Z", "requestId": "3c2a7b48-ecfb-4f97-bfb5-b3a5c08ad2b9"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/waive", "timestamp": "2026-12-13T16:17:35.881Z", "requestId": "b6124328-2497-4afd-a3d8-4f3847ab0c6e"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/waive", "timestamp": "2026-12-13T16:17:35.885Z", "requestId": "add54759-3fed-417a-aa83-dc8205e78f9e"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/waive", "timestamp": "2026-12-13T16:17:35.888Z", "requestId": "174d7599-9126-4e08-9288-5a53efe941bc"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/9a7b330a-a736-21e5-8f2b-3c5e8d7f1a20/waive", "timestamp": "2026-12-13T16:17:35.892Z", "requestId": "9da0cf64-0c65-4d3d-a733-e9388ab89b30"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000/waive", "timestamp": "2026-12-13T16:17:47.350Z", "requestId": "cb6c1e47-fbc1-47cb-aacd-0ad58c168de3"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/fees/00000000-0000-4000-8000-000000000000/waive", "timestamp": "2026-12-13T16:17:47.369Z", "requestId": "6ee667b7-64d5-4aa8-9076-333a7bc34b04"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/fees/00000000-0000-4000-8000-000000000000/waive", "timestamp": "2026-12-13T16:17:47.374Z", "requestId": "6a9f0a9c-9916-407b-8d4b-d4a2fceb8ae1"}
{"statusCode": 404, "error": "Not Found", "code": "FEE_NOT_FOUND", "message": "Fee not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/00000000-0000-4000-8000-000000000000/waive", "timestamp": "2026-12-13T16:17:40.626Z", "requestId": "228e879b-d9a1-4d27-97a1-4986afe66b3d"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/fees/00000000-0000-4000-8000-000000000000/waive", "timestamp": "2026-12-13T16:17:47.346Z", "requestId": "dd6089fc-d310-4e11-996c-5a2a13157e0e"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_ALREADY_WAIVED", "message": "This fee is already waived.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/831f3b35-a450-4032-b20d-9995fe8332ca/waive", "timestamp": "2026-12-13T16:17:40.613Z", "requestId": "bbd460c6-8ecc-4e36-9c40-9a2c78dd096e"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_ALREADY_PAID", "message": "This fee is already fully paid.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/fees/1943b7c2-5023-47ab-aa9a-cee011a6d6a2/waive", "timestamp": "2026-12-13T16:17:40.707Z", "requestId": "e3209dc0-beca-4d3d-a6a5-8541b9c6d8e7"}
{"statusCode": 409, "error": "Conflict", "code": "FEE_CHANGED", "message": "This fee was just changed by another request. Refresh and try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/fees/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/waive", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## GET /gyms/{gymId}/membership/fees: My fees

- **Method and path:** `GET /api/v1/gyms/{gymId}/membership/fees`
- **Access:** Active member of the gym (the MEMBER role).
- **What it does:** The member's own fees in this gym with every receipt, newest period first, at most 100. Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/fees HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "feeId": "1943b7c2-5023-47ab-aa9a-cee011a6d6a2",
      "plan": {
        "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
        "name": "Monthly"
      },
      "periodStart": "2027-01-07",
      "periodEnd": "2027-02-05",
      "dueDate": "2027-01-07",
      "amount": 1200,
      "amountPaid": 1200,
      "balance": 0,
      "waivedAmount": 0,
      "status": "PAID",
      "paidAt": "2026-12-13T16:17:40.666Z",
      "createdAt": "2026-12-13T16:17:40.200Z",
      "payments": [
        {
          "paymentId": "c3148db6-d7d8-4ea4-a285-f647793714e6",
          "receiptNo": "R-000004",
          "kind": "PAYMENT",
          "amount": 1200,
          "method": "BANK_TRANSFER",
          "paidAt": "2026-12-13T16:17:40.666Z",
          "note": null,
          "reversesReceiptNo": null,
          "reversed": false,
          "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
        }
      ]
    },
    {
      "feeId": "81505ae3-e317-41e0-9827-31774620ee80",
      "plan": {
        "planId": "7b3350a7-1927-4656-a883-5d456b9c8e09",
        "name": "Monthly"
      },
      "periodStart": "2026-12-03",
      "periodEnd": "2027-01-01",
      "dueDate": "2026-12-07",
      "amount": 1000,
      "amountPaid": 400,
      "balance": 600,
      "waivedAmount": 0,
      "status": "OVERDUE",
      "paidAt": null,
      "createdAt": "2026-12-13T16:17:40.075Z",
      "payments": [
        {
          "paymentId": "3780a91a-c144-4309-991f-7c4c3ae6238b",
          "receiptNo": "R-000001",
          "kind": "PAYMENT",
          "amount": 400,
          "method": "UPI",
          "paidAt": "2026-12-12T00:00:00.000Z",
          "note": "First part",
          "reversesReceiptNo": null,
          "reversed": false,
          "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
        },
        {
          "paymentId": "dee244f6-1155-4c4a-abb1-8ac3a0b39274",
          "receiptNo": "R-000002",
          "kind": "PAYMENT",
          "amount": 200,
          "method": "CASH",
          "paidAt": "2026-12-13T16:17:40.329Z",
          "note": null,
          "reversesReceiptNo": null,
          "reversed": true,
          "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
        },
        {
          "paymentId": "831c1e01-4974-4a7d-90a5-17256d4667f6",
          "receiptNo": "X-000001",
          "kind": "REVERSAL",
          "amount": -200,
          "method": "CASH",
          "paidAt": "2026-12-13T16:17:40.377Z",
          "note": "REVERSAL OF R-000002: Entered the wrong amount",
          "reversesReceiptNo": "R-000002",
          "reversed": false,
          "recordedById": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e"
        }
      ]
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | Fees |
| `items[].feeId` | string, UUID | Fee id |
| `items[].plan` | object, or null | The plan the fee was created from |
| `items[].plan.planId` | string, UUID | Plan id |
| `items[].plan.name` | string | Current name of the plan |
| `items[].periodStart` | string, YYYY-MM-DD (IST calendar day) | First day covered |
| `items[].periodEnd` | string, YYYY-MM-DD (IST calendar day) | Last day covered: periodStart + durationDays - 1 |
| `items[].dueDate` | string, YYYY-MM-DD (IST calendar day) | Last day to pay without being overdue |
| `items[].amount` | number | Rupees charged |
| `items[].amountPaid` | number | Rupees paid so far, after reversals |
| `items[].balance` | number | Rupees still owed; 0 when waived |
| `items[].waivedAmount` | number | Rupees forgiven |
| `items[].status` | string: PENDING, PARTIAL, PAID, OVERDUE or WAIVED | Worked out when read. See the ledger rules in this file |
| `items[].paidAt` | string, ISO 8601 date-time in UTC, or null | Date of the payment that completed the fee |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | When the fee was created |
| `items[].payments` | array of objects | Every ledger entry, oldest payment date first |
| `items[].payments[].paymentId` | string, UUID | Ledger entry id |
| `items[].payments[].receiptNo` | string | `R-000001` style for payments, `X-000001` style for reversals. Each runs per gym |
| `items[].payments[].kind` | string: PAYMENT or REVERSAL | Kind of entry |
| `items[].payments[].amount` | number | Rupees; negative for a reversal |
| `items[].payments[].method` | string: CASH, UPI, CARD, BANK_TRANSFER or OTHER | How it was paid |
| `items[].payments[].paidAt` | string, ISO 8601 date-time in UTC | Payment date |
| `items[].payments[].note` | string, or null | Note. A reversal note starts with `REVERSAL OF R-000002: ` and then the reason |
| `items[].payments[].reversesReceiptNo` | string, or null | For a reversal, the receipt it cancels |
| `items[].payments[].reversed` | boolean | true for a payment that was cancelled later |
| `items[].payments[].recordedById` | string, UUID | User who recorded it |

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
| 404 Not Found | `MEMBERSHIP_NOT_FOUND` | Active in the gym, but only as owner or trainer |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/fees", "timestamp": "2026-12-13T16:17:35.893Z", "requestId": "9412ec9a-a8f8-4971-be1e-2f28d6bd0fd0"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/fees", "timestamp": "2026-12-13T16:17:35.894Z", "requestId": "82d0916d-e87c-46d0-b20a-6837e568b78e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/fees", "timestamp": "2026-12-13T16:17:35.896Z", "requestId": "b4cd429b-9583-4e5e-bfb3-eadeb3097fbe"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/fees", "timestamp": "2026-12-13T16:17:35.900Z", "requestId": "c4a2156d-06bc-4c03-a8d6-fb4083fd9bab"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/fees", "timestamp": "2026-12-13T16:17:35.903Z", "requestId": "69b48ba4-73af-48b3-9b04-c26d3b8d0f64"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/fees", "timestamp": "2026-12-13T16:17:35.907Z", "requestId": "c4d16f1e-f816-4ba1-90a9-9670e863b9de"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/membership/fees", "timestamp": "2026-12-13T16:17:35.911Z", "requestId": "997b77d3-0886-43c3-9714-5104558b6142"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBERSHIP_NOT_FOUND", "message": "You are not a member of this gym.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/membership/fees", "timestamp": "2026-12-13T16:17:40.739Z", "requestId": "5635663a-fb31-4266-b85c-7c4a9b58e690"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/membership/fees", "timestamp": "2026-12-13T16:17:47.378Z", "requestId": "0f6d45a5-3d7b-4a17-b1e4-a502876858a4"}
```
