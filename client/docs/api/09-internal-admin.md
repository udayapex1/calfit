# Internal admin control

Operations by the CALFIT team, protected by an API key. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`GET /internal/admin/gyms`](#get-internaladmingyms-list-and-search-gyms) | List and search gyms | CALFIT team, with the `x-admin-api-key` header. No user token is used |
| [`GET /internal/admin/gyms/{gymId}`](#get-internaladmingymsgymid-one-gym) | One gym | CALFIT team, with the `x-admin-api-key` header. No user token is used |
| [`GET /internal/admin/gyms/{gymId}/audit-log`](#get-internaladmingymsgymidaudit-log-audit-log-of-a-gym) | Audit log of a gym | CALFIT team, with the `x-admin-api-key` header. No user token is used |
| [`PATCH /internal/admin/gyms/{gymId}/status`](#patch-internaladmingymsgymidstatus-suspend-or-reactivate-a-gym) | Suspend or reactivate a gym | CALFIT team, with the `x-admin-api-key` header. No user token is used |
| [`PATCH /internal/admin/gyms/{gymId}/subscription`](#patch-internaladmingymsgymidsubscription-extend-a-trial-or-set-the-subscription-status) | Extend a trial or set the subscription status | CALFIT team, with the `x-admin-api-key` header. No user token is used |

## GET /internal/admin/gyms: List and search gyms

- **Method and path:** `GET /api/v1/internal/admin/gyms`
- **Access:** CALFIT team, with the `x-admin-api-key` header. No user token is used.
- **What it does:** Newest first. Owner numbers are masked.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `x-admin-api-key` | Yes | The value of `ADMIN_API_KEY` on the server |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `q` | string | No | none | 2 to 80 characters: part of the name or city, or the exact join code |
| `status` | string | No | both | `ACTIVE` or `SUSPENDED`; upper case |
| `subscriptionStatus` | string | No | all | `TRIAL`, `ACTIVE`, `GRACE` or `READ_ONLY`; upper case. Ended trials count as READ_ONLY |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. An unknown id answers an empty page |

**Request body**: none

**Example request**

```http
GET /api/v1/internal/admin/gyms?q=iron&limit=1 HTTP/1.1
Host: localhost:3000
x-admin-api-key: <ADMIN_API_KEY>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "name": "Iron Temple Gym",
      "code": "RW9CRC",
      "city": "Jabalpur",
      "status": "ACTIVE",
      "createdAt": "2026-12-13T16:17:37.949Z",
      "owners": [
        {
          "userId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
          "name": "Asha Rao",
          "phoneMasked": "+91******3210"
        }
      ],
      "subscription": {
        "status": "TRIAL",
        "trialEndsAt": "2027-02-13T16:17:37.948Z",
        "trialDaysLeft": 62,
        "currentPeriodEnd": null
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
| `items[].gymId` | string, UUID | Gym id |
| `items[].name` | string | Gym name |
| `items[].code` | string, 6 characters | Join code |
| `items[].city` | string, or null | City |
| `items[].status` | string: ACTIVE or SUSPENDED | Gym status |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | Created |
| `items[].owners` | array of objects | Active owners |
| `items[].owners[].userId` | string, UUID | User id |
| `items[].owners[].name` | string, or null | Name |
| `items[].owners[].phoneMasked` | string | Masked number |
| `items[].subscription` | object, or null | Subscription |
| `items[].subscription.status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | Effective status: an ended trial shows READ_ONLY |
| `items[].subscription.trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `items[].subscription.trialDaysLeft` | integer, or null | Days left, rounded up; null when not on trial |
| `items[].subscription.currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A filter, limit or cursor breaks a rule |
| 401 Unauthorized | `ADMIN_API_KEY_INVALID` | The x-admin-api-key header is missing or wrong |
| 404 Not Found | `NOT_FOUND` | ADMIN_API_KEY is not set on this server |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "q", "message": "Too small: expected string to have >=2 characters"}, {"field": "status", "message": "Invalid option: expected one of \"ACTIVE\"|\"SUSPENDED\""}], "path": "/api/v1/internal/admin/gyms", "timestamp": "2026-12-13T16:17:45.445Z", "requestId": "454bccd8-77bc-41f4-bc08-305cdd58a3cc"}
{"statusCode": 401, "error": "Unauthorized", "code": "ADMIN_API_KEY_INVALID", "message": "Invalid admin API key.", "path": "/api/v1/internal/admin/gyms", "timestamp": "2026-12-13T16:17:36.873Z", "requestId": "bc74dc0d-e671-4104-abd6-8707069b5184"}
{"statusCode": 404, "error": "Not Found", "code": "NOT_FOUND", "message": "Not Found", "path": "/api/v1/internal/admin/gyms", "timestamp": "2026-12-13T16:17:36.878Z", "requestId": "e19ec5c0-bab3-42c5-8f2a-4ca1508503b2"}
```

## GET /internal/admin/gyms/{gymId}: One gym

- **Method and path:** `GET /api/v1/internal/admin/gyms/{gymId}`
- **Access:** CALFIT team, with the `x-admin-api-key` header. No user token is used.
- **What it does:** The list fields, the address, counts and the latest check-in.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `x-admin-api-key` | Yes | The value of `ADMIN_API_KEY` on the server |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/internal/admin/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9 HTTP/1.1
Host: localhost:3000
x-admin-api-key: <ADMIN_API_KEY>
```

**Success response:** `200 OK`

```json
{
  "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "name": "Iron Temple Gym",
  "code": "RW9CRC",
  "city": "Jabalpur",
  "status": "ACTIVE",
  "createdAt": "2026-12-13T16:17:37.949Z",
  "owners": [
    {
      "userId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
      "name": "Asha Rao",
      "phoneMasked": "+91******3210"
    }
  ],
  "subscription": {
    "status": "TRIAL",
    "trialEndsAt": "2027-02-13T16:17:37.948Z",
    "trialDaysLeft": 62,
    "currentPeriodEnd": null
  },
  "address": "12 Wright Town",
  "state": "Madhya Pradesh",
  "pincode": "482002",
  "checkInRadiusM": 200,
  "members": {
    "active": 4,
    "invited": 4,
    "pending": 0
  },
  "activeTrainers": 1,
  "lastCheckInAt": "2026-12-13T16:17:42.631Z"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `gymId` | string, UUID | Gym id |
| `name` | string | Gym name |
| `code` | string, 6 characters | Join code |
| `city` | string, or null | City |
| `status` | string: ACTIVE or SUSPENDED | Gym status |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `owners` | array of objects | Active owners |
| `owners[].userId` | string, UUID | User id |
| `owners[].name` | string, or null | Name |
| `owners[].phoneMasked` | string | Masked number |
| `subscription` | object, or null | Subscription |
| `subscription.status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | Effective status: an ended trial shows READ_ONLY |
| `subscription.trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `subscription.trialDaysLeft` | integer, or null | Days left, rounded up; null when not on trial |
| `subscription.currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |
| `address` | string, or null | Address |
| `state` | string, or null | State |
| `pincode` | string, or null | Pincode |
| `checkInRadiusM` | integer | Check-in radius in metres |
| `members` | object | Member counts |
| `members.active` | integer | Active |
| `members.invited` | integer | Invited |
| `members.pending` | integer | Waiting for approval |
| `activeTrainers` | integer | Active trainers |
| `lastCheckInAt` | string, ISO 8601 date-time in UTC, or null | Latest valid check-in |

**Error responses**

| Status | Code | When |
|---|---|---|
| 401 Unauthorized | `ADMIN_API_KEY_INVALID` | The x-admin-api-key header is missing or wrong |
| 404 Not Found | `NOT_FOUND` | ADMIN_API_KEY is not set on this server |
| 404 Not Found | `GYM_NOT_FOUND` | No gym with this id |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "ADMIN_API_KEY_INVALID", "message": "Invalid admin API key.", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:36.880Z", "requestId": "8b4af2a2-586f-4860-afaa-2a30bf687185"}
{"statusCode": 404, "error": "Not Found", "code": "NOT_FOUND", "message": "Not Found", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60", "timestamp": "2026-12-13T16:17:36.883Z", "requestId": "eb258b3b-68e5-45de-ac73-7e4a10f76364"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/internal/admin/gyms/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:45.470Z", "requestId": "0618c18d-5492-40a2-88a6-0a055834f050"}
```

## GET /internal/admin/gyms/{gymId}/audit-log: Audit log of a gym

- **Method and path:** `GET /api/v1/internal/admin/gyms/{gymId}/audit-log`
- **Access:** CALFIT team, with the `x-admin-api-key` header. No user token is used.
- **What it does:** Newest first. Actions made with the admin key have no `actorId`.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `x-admin-api-key` | Yes | The value of `ADMIN_API_KEY` on the server |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. An unknown id answers an empty page |

**Request body**: none

**Example request**

```http
GET /api/v1/internal/admin/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/audit-log?limit=3 HTTP/1.1
Host: localhost:3000
x-admin-api-key: <ADMIN_API_KEY>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "id": "b28637fb-dd3e-431c-929a-d55eb4e19713",
      "actorId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
      "action": "reminder_settings.disabled",
      "entityType": "reminder_settings",
      "entityId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "metadata": {},
      "createdAt": "2026-12-13T16:17:45.410Z"
    },
    {
      "id": "706587ab-a647-48f2-aecd-2c6fc68fc758",
      "actorId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
      "action": "reminder_settings.updated",
      "entityType": "reminder_settings",
      "entityId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "metadata": {
        "changes": {
          "remindBeforeDays": 2,
          "overdueRepeatEveryDays": 2
        }
      },
      "createdAt": "2026-12-13T16:17:44.745Z"
    },
    {
      "id": "fa4a1e5f-1cee-4560-b31e-277c48fd5115",
      "actorId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
      "action": "reminder_settings.enabled",
      "entityType": "reminder_settings",
      "entityId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "metadata": {},
      "createdAt": "2026-12-13T16:17:44.684Z"
    }
  ],
  "nextCursor": "fa4a1e5f-1cee-4560-b31e-277c48fd5115"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].id` | string, UUID | Entry id |
| `items[].actorId` | string, UUID, or null | User who did it; null for the admin key |
| `items[].action` | string, for example gym.updated | What happened |
| `items[].entityType` | string, or null | Kind of record |
| `items[].entityId` | string, or null | Id of the record |
| `items[].metadata` | object, or null | Details; the keys depend on the action |
| `items[].metadata.*` | any | Keys depend on the action |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | When |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | limit or cursor breaks a rule |
| 401 Unauthorized | `ADMIN_API_KEY_INVALID` | The x-admin-api-key header is missing or wrong |
| 404 Not Found | `NOT_FOUND` | ADMIN_API_KEY is not set on this server |
| 404 Not Found | `GYM_NOT_FOUND` | No gym with this id |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "limit", "message": "Too small: expected number to be >=1"}], "path": "/api/v1/internal/admin/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/audit-log", "timestamp": "2026-12-13T16:17:45.484Z", "requestId": "7955e224-3b2f-4c6a-b4e2-c9eba0c7a92e"}
{"statusCode": 401, "error": "Unauthorized", "code": "ADMIN_API_KEY_INVALID", "message": "Invalid admin API key.", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/audit-log", "timestamp": "2026-12-13T16:17:36.885Z", "requestId": "52020772-b132-4c7f-9ead-5b564796fc03"}
{"statusCode": 404, "error": "Not Found", "code": "NOT_FOUND", "message": "Not Found", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/audit-log", "timestamp": "2026-12-13T16:17:36.889Z", "requestId": "a32188f1-a3cb-4ef0-ab49-2ae8686261ca"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/internal/admin/gyms/00000000-0000-4000-8000-000000000000/audit-log", "timestamp": "2026-12-13T16:17:45.489Z", "requestId": "9e5efa9d-811f-4fde-b355-3a8d24ae07cb"}
```

## PATCH /internal/admin/gyms/{gymId}/status: Suspend or reactivate a gym

- **Method and path:** `PATCH /api/v1/internal/admin/gyms/{gymId}/status`
- **Access:** CALFIT team, with the `x-admin-api-key` header. No user token is used.
- **What it does:** Suspending hides the gym from preview and joining and stops changes, check-ins and reminders. Reading still works and nothing is deleted. Asking for the current status changes nothing.
- **Database:** Updates the gym and writes `gym.admin_suspended` or `gym.admin_reactivated` with the reason.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `x-admin-api-key` | Yes | The value of `ADMIN_API_KEY` on the server |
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
| `status` | string | Yes | none | `ACTIVE` or `SUSPENDED` |
| `reason` | string | Yes | none | 3 to 200 characters after trimming. Kept in the audit log |

Unknown fields are refused.

**Example request**

```http
PATCH /api/v1/internal/admin/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/status HTTP/1.1
Host: localhost:3000
x-admin-api-key: <ADMIN_API_KEY>
Content-Type: application/json

{
  "status": "SUSPENDED",
  "reason": "Duplicate listing"
}
```

**Success response:** `200 OK`

```json
{
  "gymId": "90d5f7c0-62e4-49ab-ba85-d7d50247ffa1",
  "name": "Pulse Fitness",
  "code": "TTE49A",
  "city": "Bhopal",
  "status": "SUSPENDED",
  "createdAt": "2026-12-13T16:17:38.023Z",
  "owners": [
    {
      "userId": "0befbbec-778d-45c1-b07d-fd125871796d",
      "name": "Vikram Singh",
      "phoneMasked": "+91******3220"
    }
  ],
  "subscription": {
    "status": "TRIAL",
    "trialEndsAt": "2027-02-13T16:17:38.022Z",
    "trialDaysLeft": 62,
    "currentPeriodEnd": null
  },
  "address": null,
  "state": null,
  "pincode": null,
  "checkInRadiusM": 150,
  "members": {
    "active": 2,
    "invited": 0,
    "pending": 0
  },
  "activeTrainers": 1,
  "lastCheckInAt": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `gymId` | string, UUID | Gym id |
| `name` | string | Gym name |
| `code` | string, 6 characters | Join code |
| `city` | string, or null | City |
| `status` | string: ACTIVE or SUSPENDED | Gym status |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `owners` | array of objects | Active owners |
| `owners[].userId` | string, UUID | User id |
| `owners[].name` | string, or null | Name |
| `owners[].phoneMasked` | string | Masked number |
| `subscription` | object, or null | Subscription |
| `subscription.status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | Effective status: an ended trial shows READ_ONLY |
| `subscription.trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `subscription.trialDaysLeft` | integer, or null | Days left, rounded up; null when not on trial |
| `subscription.currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |
| `address` | string, or null | Address |
| `state` | string, or null | State |
| `pincode` | string, or null | Pincode |
| `checkInRadiusM` | integer | Check-in radius in metres |
| `members` | object | Member counts |
| `members.active` | integer | Active |
| `members.invited` | integer | Invited |
| `members.pending` | integer | Waiting for approval |
| `activeTrainers` | integer | Active trainers |
| `lastCheckInAt` | string, ISO 8601 date-time in UTC, or null | Latest valid check-in |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | An unknown field, a wrong status, or a reason that is not 3 to 200 characters |
| 401 Unauthorized | `ADMIN_API_KEY_INVALID` | The x-admin-api-key header is missing or wrong |
| 404 Not Found | `NOT_FOUND` | ADMIN_API_KEY is not set on this server |
| 404 Not Found | `GYM_NOT_FOUND` | No gym with this id |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "status", "message": "Invalid option: expected one of \"ACTIVE\"|\"SUSPENDED\""}, {"field": "reason", "message": "Invalid input: expected string, received undefined"}], "path": "/api/v1/internal/admin/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/status", "timestamp": "2026-12-13T16:17:45.545Z", "requestId": "1e68a44f-e7e1-43f9-a423-359ca7ec0ed4"}
{"statusCode": 401, "error": "Unauthorized", "code": "ADMIN_API_KEY_INVALID", "message": "Invalid admin API key.", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/status", "timestamp": "2026-12-13T16:17:36.891Z", "requestId": "a780cbf4-8e6b-4d9c-af55-34e7d58d5d2d"}
{"statusCode": 404, "error": "Not Found", "code": "NOT_FOUND", "message": "Not Found", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/status", "timestamp": "2026-12-13T16:17:36.893Z", "requestId": "efbcc15b-b1cc-46cb-8773-bed28817f0f6"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/internal/admin/gyms/00000000-0000-4000-8000-000000000000/status", "timestamp": "2026-12-13T16:17:45.557Z", "requestId": "85595583-4410-4821-a228-f49f6a33f8c8"}
```

## PATCH /internal/admin/gyms/{gymId}/subscription: Extend a trial or set the subscription status

- **Method and path:** `PATCH /api/v1/internal/admin/gyms/{gymId}/subscription`
- **Access:** CALFIT team, with the `x-admin-api-key` header. No user token is used.
- **What it does:** A future `trialEndsAt` without a status puts a READ_ONLY gym back on TRIAL. GRACE cannot be set here.
- **Database:** Updates the subscription and writes `subscription.admin_updated` with the old and new values.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `x-admin-api-key` | Yes | The value of `ADMIN_API_KEY` on the server |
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
| `status` | string | No | unchanged | `TRIAL`, `ACTIVE` or `READ_ONLY` |
| `trialEndsAt` | string, ISO 8601 date-time with a time zone | No | unchanged | For example `2027-03-13T18:30:00Z` |

Unknown fields are refused. At least one field is required.

**Example request (Extending the trial of a read-only gym puts it back on TRIAL)**

```http
PATCH /api/v1/internal/admin/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/subscription HTTP/1.1
Host: localhost:3000
x-admin-api-key: <ADMIN_API_KEY>
Content-Type: application/json

{
  "trialEndsAt": "2027-03-13T18:30:00Z"
}
```

**Success response (Extending the trial of a read-only gym puts it back on TRIAL):** `200 OK`

```json
{
  "gymId": "90d5f7c0-62e4-49ab-ba85-d7d50247ffa1",
  "status": "TRIAL",
  "trialStartsAt": "2026-12-13T16:17:38.022Z",
  "trialEndsAt": "2027-03-13T18:30:00.000Z",
  "currentPeriodEnd": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `gymId` | string, UUID | Gym id |
| `status` | string: TRIAL, ACTIVE, GRACE or READ_ONLY | Effective status after the change |
| `trialStartsAt` | string, ISO 8601 date-time in UTC | Start of the trial |
| `trialEndsAt` | string, ISO 8601 date-time in UTC | End of the trial |
| `currentPeriodEnd` | string, ISO 8601 date-time in UTC, or null | End of the paid period |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | An unknown field, an empty body, a wrong status, or a date without a time zone |
| 400 Bad Request | `TRIAL_END_IN_PAST` | status is TRIAL but the trial end is in the past |
| 401 Unauthorized | `ADMIN_API_KEY_INVALID` | The x-admin-api-key header is missing or wrong |
| 404 Not Found | `NOT_FOUND` | ADMIN_API_KEY is not set on this server |
| 404 Not Found | `SUBSCRIPTION_NOT_FOUND` | No gym or subscription with this id |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "status", "message": "Invalid option: expected one of \"TRIAL\"|\"ACTIVE\"|\"READ_ONLY\""}], "path": "/api/v1/internal/admin/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/subscription", "timestamp": "2026-12-13T16:17:45.586Z", "requestId": "835c927f-efe4-4c27-ad01-df750696c526"}
{"statusCode": 400, "error": "Bad Request", "code": "TRIAL_END_IN_PAST", "message": "The trial has already ended. Send a future trialEndsAt to put this gym on TRIAL.", "path": "/api/v1/internal/admin/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/subscription", "timestamp": "2026-12-13T16:17:45.593Z", "requestId": "cfbc5f64-bd10-4fd6-901b-1628cd1a1f66"}
{"statusCode": 401, "error": "Unauthorized", "code": "ADMIN_API_KEY_INVALID", "message": "Invalid admin API key.", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/subscription", "timestamp": "2026-12-13T16:17:36.895Z", "requestId": "e379c159-310b-4a21-980b-50b4dda92f1e"}
{"statusCode": 404, "error": "Not Found", "code": "NOT_FOUND", "message": "Not Found", "path": "/api/v1/internal/admin/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/subscription", "timestamp": "2026-12-13T16:17:36.896Z", "requestId": "0818180a-4734-41d7-9ea6-4007ac1c0247"}
{"statusCode": 404, "error": "Not Found", "code": "SUBSCRIPTION_NOT_FOUND", "message": "Gym subscription not found.", "path": "/api/v1/internal/admin/gyms/00000000-0000-4000-8000-000000000000/subscription", "timestamp": "2026-12-13T16:17:45.599Z", "requestId": "bf6e41d7-b1ab-4e50-a43a-d207105d0057"}
```

## GET /internal/admin/reports: Reports from the app

What people reported, oldest first. Query: `status` (`OPEN` by default, `REVIEWING`, `ACTIONED`, `DISMISSED`), `limit` (1-100, default 50), `cursor`. Each item has the `reason`, `details`, the `reporter`, and the `target`: the person, the post with its author, text and photo, or the comment. Phone numbers are not included.

## PATCH /internal/admin/reports/{reportId}: Answer a report

Closes every open report about the same thing and writes an audit log entry.

| `action` | What happens |
|---|---|
| `DISMISS` | Nothing changes for the person |
| `REMOVE_POST` | The post leaves every feed |
| `SUSPEND_USER` | The person (for a post: its author) can no longer use the app. A reported post is removed too |

`note` is optional, 3 to 200 characters. Errors: `REPORT_NOT_FOUND` (404), `REPORT_ALREADY_RESOLVED` and `REPORT_ACTION_DOES_NOT_FIT` (409).

```json
{ "action": "SUSPEND_USER", "note": "Repeated harassment" }
```

## PATCH /internal/admin/users/{userId}/status: Suspend or reactivate a person

Nothing is deleted, so a suspension can be taken back. `reason` is required. Errors: `USER_NOT_FOUND` (404).

```json
{ "status": "ACTIVE", "reason": "Suspended by mistake" }
```
