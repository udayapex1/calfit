# Holidays and rest days

Gym holidays, and how rest days work. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`GET /gyms/{gymId}/holidays`](#get-gymsgymidholidays-list-holidays) | List holidays | Anyone active in the gym: member, trainer or owner |
| [`POST /gyms/{gymId}/holidays`](#post-gymsgymidholidays-declare-a-holiday) | Declare a holiday | Owner of the gym |
| [`DELETE /gyms/{gymId}/holidays/{holidayId}`](#delete-gymsgymidholidaysholidayid-remove-a-holiday) | Remove a holiday | Owner of the gym |

## Rest days

There is no route to take or cancel a rest day. A rest day is one missed day that the streak engine forgives, and it is used automatically by the next check-in. `GET /users/me/streak` shows it in `restDay`. The exact rule is in [10-engine-specifications.md](10-engine-specifications.md#streak-engine).

A holiday is different: it belongs to a gym, the owner declares it in advance, and it does not use up the rest day.

## GET /gyms/{gymId}/holidays: List holidays

- **Method and path:** `GET /api/v1/gyms/{gymId}/holidays`
- **Access:** Anyone active in the gym: member, trainer or owner.
- **What it does:** By date, at most 400. Works in read-only and suspended gyms.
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
| `from` | string, YYYY-MM-DD | No | today in IST | A real date |
| `to` | string, YYYY-MM-DD | No | 365 days after `from` | Not before `from` |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays?from=2026-12-13&to=2027-01-12 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "id": "07a54f85-466c-4be4-8937-cce469234415",
      "date": "2026-12-25",
      "reason": "Christmas"
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | Holidays |
| `items[].id` | string, UUID | Holiday id |
| `items[].date` | string, YYYY-MM-DD (IST calendar day) | The closed day |
| `items[].reason` | string, or null | Reason |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A date is malformed, or "to" is before "from" |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "to", "message": "\"to\" must not be before \"from\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays", "timestamp": "2026-12-13T16:17:38.492Z", "requestId": "28546e96-166b-479e-a967-c6a82d76a8cb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.516Z", "requestId": "11b232ec-bd68-4717-9e2a-627891a546c3"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.517Z", "requestId": "a31ed2e0-65a7-4bb3-ac67-612e6747edc0"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.519Z", "requestId": "5074eaf8-cc00-415c-9d89-36261db7ad82"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.523Z", "requestId": "e9a3e2d5-f076-4fc2-8718-dfdaca8d315d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.526Z", "requestId": "a50913b0-8f24-43dc-9c57-530fb7c75943"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.530Z", "requestId": "af122fa1-7d01-4107-acc5-502711e2f1ce"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.534Z", "requestId": "8474ca3e-2930-46cd-b363-164673440faf"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/holidays", "timestamp": "2026-12-13T16:17:46.518Z", "requestId": "0b8be312-008a-4fe0-ac37-b5e69465ee3c"}
```

## POST /gyms/{gymId}/holidays: Declare a holiday

- **Method and path:** `POST /api/v1/gyms/{gymId}/holidays`
- **Access:** Owner of the gym.
- **What it does:** A day the gym is closed. It does not break the streak of a person whose gyms are all closed that day. Past days are refused because they would rewrite streaks. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the holiday and writes `gym.holiday_added`. Members get no notification.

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
| `date` | string, YYYY-MM-DD | Yes | none | Today to 365 days ahead, in IST |
| `reason` | string | No | null | At most 100 characters |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "date": "2026-12-25",
  "reason": "Christmas"
}
```

**Success response:** `201 Created`

```json
{
  "id": "07a54f85-466c-4be4-8937-cce469234415",
  "date": "2026-12-25",
  "reason": "Christmas"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `id` | string, UUID | Holiday id |
| `date` | string, YYYY-MM-DD (IST calendar day) | The closed day |
| `reason` | string, or null | Reason |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `HOLIDAY_DATE_INVALID` | The date is before today or more than 365 days ahead |
| 400 Bad Request | `VALIDATION_FAILED` | Not a real YYYY-MM-DD date, or the reason is over 100 characters |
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
| 409 Conflict | `HOLIDAY_EXISTS` | This date is already a holiday |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "HOLIDAY_DATE_INVALID", "message": "A holiday must fall between today and 365 days from now.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays", "timestamp": "2026-12-13T16:17:38.409Z", "requestId": "14121675-3dd2-4c3f-8782-218ea166412e"}
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "date", "message": "Use the format YYYY-MM-DD with a real calendar date"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays", "timestamp": "2026-12-13T16:17:38.413Z", "requestId": "13d5ad04-cb25-4603-89e3-a9b1c28136cc"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.535Z", "requestId": "f145481b-fc62-4dcb-8681-eb81cd299b70"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.536Z", "requestId": "585f2e4f-f897-4736-be84-a144c9f18787"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.538Z", "requestId": "07cad6ad-e4b4-4c6d-bc4d-d417b2324404"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.542Z", "requestId": "c63d08d6-8c53-41ad-8a2c-fcbaaa50b922"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.546Z", "requestId": "7a467e3f-4926-48aa-89d4-cc26ad80c96c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.550Z", "requestId": "309e0ff1-d04c-48e1-bdff-5ecd4726df01"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays", "timestamp": "2026-12-13T16:17:35.553Z", "requestId": "163df1ac-03ad-4c09-9c07-55265849f1a9"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/holidays", "timestamp": "2026-12-13T16:17:46.601Z", "requestId": "bdabdc87-6ac4-4dd2-bae2-621acc1d5447"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/holidays", "timestamp": "2026-12-13T16:17:46.636Z", "requestId": "21a7ad8f-4438-430f-9511-55ed9631dd37"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/holidays", "timestamp": "2026-12-13T16:17:46.647Z", "requestId": "1e0267d4-8444-476d-9c1e-ad174b3312ad"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/holidays", "timestamp": "2026-12-13T16:17:46.591Z", "requestId": "f5ffa5e0-c2b6-46b4-8adc-9ec382d7736f"}
{"statusCode": 409, "error": "Conflict", "code": "HOLIDAY_EXISTS", "message": "A holiday is already declared for this date.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays", "timestamp": "2026-12-13T16:17:38.404Z", "requestId": "0f0a6e3e-f15b-4bf3-a9f8-923048a9071c"}
```

## DELETE /gyms/{gymId}/holidays/{holidayId}: Remove a holiday

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/holidays/{holidayId}`
- **Access:** Owner of the gym.
- **What it does:** Only days after today can be removed, so a holiday declared for today is final. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Deletes the holiday and writes `gym.holiday_removed`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `holidayId` | string, UUID | Yes | Holiday id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays/07a54f85-466c-4be4-8937-cce469234415 HTTP/1.1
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
| 404 Not Found | `HOLIDAY_NOT_FOUND` | No holiday with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `HOLIDAY_LOCKED` | The holiday is today or in the past |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays/7c9e6679-7425-40de-944b-e07fc1f90ae7", "timestamp": "2026-12-13T16:17:35.554Z", "requestId": "e6e5a7f8-2308-4e80-8156-55e00f129c53"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays/7c9e6679-7425-40de-944b-e07fc1f90ae7", "timestamp": "2026-12-13T16:17:35.556Z", "requestId": "3282ff80-46b6-4d46-8e72-950042d3c954"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays/7c9e6679-7425-40de-944b-e07fc1f90ae7", "timestamp": "2026-12-13T16:17:35.558Z", "requestId": "6f2df69b-1461-4e10-8b06-e16eca22ab03"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays/7c9e6679-7425-40de-944b-e07fc1f90ae7", "timestamp": "2026-12-13T16:17:35.561Z", "requestId": "c3e304d9-8285-426e-8bed-d9bde2b1f739"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays/7c9e6679-7425-40de-944b-e07fc1f90ae7", "timestamp": "2026-12-13T16:17:35.565Z", "requestId": "13270148-b347-48b5-8b10-96208f3b2acb"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays/7c9e6679-7425-40de-944b-e07fc1f90ae7", "timestamp": "2026-12-13T16:17:35.568Z", "requestId": "8635a615-adf8-4cce-8181-7e9b2f76758d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/holidays/7c9e6679-7425-40de-944b-e07fc1f90ae7", "timestamp": "2026-12-13T16:17:35.572Z", "requestId": "2e0bfc5d-a489-4425-9b8b-2430ee4b3a0b"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/holidays/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.666Z", "requestId": "183e28df-2113-4ed5-a209-959805019b27"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/holidays/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.699Z", "requestId": "e011f9e0-ec98-4fd4-a4b5-e209e9ee0806"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/holidays/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.709Z", "requestId": "c33ad3ea-49bb-407d-8c24-d4bb8c5f4b4b"}
{"statusCode": 404, "error": "Not Found", "code": "HOLIDAY_NOT_FOUND", "message": "Holiday not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/holidays/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:38.499Z", "requestId": "d1de5e95-942b-4acf-ac9a-8910c89db44a"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/holidays/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:46.656Z", "requestId": "38307c4b-9a7f-4363-99f1-b2c7d23ca838"}
{"statusCode": 409, "error": "Conflict", "code": "HOLIDAY_LOCKED", "message": "Only holidays after today can be removed.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/holidays/d93a95a9-8161-4643-8829-ed12e5cefd89", "timestamp": "2026-12-13T16:17:38.506Z", "requestId": "7db63eb7-c12e-4abf-b24a-293630cdb248"}
```
