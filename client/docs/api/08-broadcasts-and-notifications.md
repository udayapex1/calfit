# Broadcasts, notifications and fee reminders

The noticeboard, in-app notifications, push tokens and WhatsApp fee reminders. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`POST /gyms/{gymId}/broadcasts`](#post-gymsgymidbroadcasts-send-a-broadcast) | Send a broadcast | Owner of the gym |
| [`GET /gyms/{gymId}/broadcasts`](#get-gymsgymidbroadcasts-noticeboard) | Noticeboard | Anyone active in the gym: member, trainer or owner |
| [`POST /gyms/{gymId}/broadcasts/{broadcastId}/unpin`](#post-gymsgymidbroadcastsbroadcastidunpin-unpin-a-broadcast) | Unpin a broadcast | Owner of the gym |
| [`DELETE /gyms/{gymId}/broadcasts/{broadcastId}`](#delete-gymsgymidbroadcastsbroadcastid-delete-a-broadcast) | Delete a broadcast | Owner of the gym |
| [`GET /users/me/notifications`](#get-usersmenotifications-my-notifications) | My notifications | Any signed-in user |
| [`PATCH /users/me/notifications/{notificationId}/read`](#patch-usersmenotificationsnotificationidread-mark-a-notification-as-read) | Mark a notification as read | Any signed-in user |
| [`GET /users/me/notification-settings`](#get-usersmenotification-settings-what-reaches-me) | What reaches me | Any signed-in user |
| [`PATCH /users/me/notification-settings`](#patch-usersmenotification-settings-change-what-reaches-me) | Change what reaches me | Any signed-in user |
| [`POST /users/me/device-tokens`](#post-usersmedevice-tokens-register-for-push) | Register for push | Any signed-in user |
| [`DELETE /users/me/device-tokens`](#delete-usersmedevice-tokens-stop-push-on-this-device) | Stop push on this device | Any signed-in user |
| [`GET /gyms/{gymId}/reminders/settings`](#get-gymsgymidreminderssettings-reminder-settings) | Reminder settings | Owner of the gym |
| [`PATCH /gyms/{gymId}/reminders/settings`](#patch-gymsgymidreminderssettings-change-the-reminder-schedule) | Change the reminder schedule | Owner of the gym |
| [`POST /gyms/{gymId}/reminders/enable`](#post-gymsgymidremindersenable-turn-whatsapp-reminders-on) | Turn WhatsApp reminders on | Owner of the gym |
| [`POST /gyms/{gymId}/reminders/disable`](#post-gymsgymidremindersdisable-turn-whatsapp-reminders-off) | Turn WhatsApp reminders off | Owner of the gym |
| [`GET /gyms/{gymId}/reminders/history`](#get-gymsgymidremindershistory-whatsapp-reminder-history) | WhatsApp reminder history | Owner of the gym |
| [`GET /gyms/{gymId}/reminders/preview`](#get-gymsgymidreminderspreview-what-todays-whatsapp-run-would-do) | What today's WhatsApp run would do | Owner of the gym |

## POST /gyms/{gymId}/broadcasts: Send a broadcast

- **Method and path:** `POST /api/v1/gyms/{gymId}/broadcasts`
- **Access:** Owner of the gym.
- **What it does:** Posts to the noticeboard and notifies every active person except the sender. 10 per gym per IST day; deleting one does not give its place back. 3 can be pinned at a time. There is no edit: delete and send again. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the broadcast and writes `broadcast.created`. Then stores one BROADCAST notification per person and pushes them through Expo when EXPO_ACCESS_TOKEN is set. A pinned one also goes out by email. No WhatsApp.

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
| `title` | string | Yes | none | 3 to 80 characters; one line |
| `body` | string | Yes | none | 1 to 1000 characters; line breaks allowed |
| `pin` | boolean | No | `false` | Pin it |
| `pinDays` | integer | No | 7 | 1 to 30; only with `pin: true`. Today is day 1, and the pin ends at the IST midnight after the last day |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Gym closed on Sunday",
  "body": "We are closed this Sunday for maintenance.\nSee you on Monday!",
  "pin": true,
  "pinDays": 3
}
```

**Success response:** `201 Created`

```json
{
  "broadcastId": "fb0a3377-2ad2-41ce-9c81-aae186a1f22d",
  "title": "Gym closed on Sunday",
  "body": "We are closed this Sunday for maintenance.\nSee you on Monday!",
  "isPinned": true,
  "pinnedUntil": "2026-12-15T18:30:00.000Z",
  "recipientsCount": 5,
  "sentAt": "2026-12-13T16:17:43.886Z",
  "createdBy": {
    "userId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
    "name": "Asha Rao"
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `broadcastId` | string, UUID | Broadcast id |
| `title` | string | Title |
| `body` | string | Text; may contain line breaks |
| `isPinned` | boolean | Pinned right now |
| `pinnedUntil` | string, ISO 8601 date-time in UTC, or null | When the pin ends (an IST midnight); null when not pinned |
| `recipientsCount` | integer | Active people in the gym when it was sent, the owner included |
| `sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `createdBy` | object | Who sent it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A rule is broken, or pinDays was sent without pin: true |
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
| 409 Conflict | `BROADCAST_PIN_LIMIT_REACHED` | 3 broadcasts are already pinned |
| 409 Conflict | `BROADCAST_DAILY_LIMIT_REACHED` | 10 broadcasts were sent today (IST). Deleting one does not give its place back |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "title", "message": "Title must be at least 3 characters"}, {"field": "body", "message": "Message is required"}, {"field": "pinDays", "message": "pinDays is only allowed when pin is true"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts", "timestamp": "2026-12-13T16:17:43.903Z", "requestId": "92928ce3-167c-438d-ad96-de28f425b326"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.595Z", "requestId": "8ba0f427-136d-47eb-8292-b0ca1295a5d4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.596Z", "requestId": "d9a01752-e468-458b-b429-7579cdf6ebcc"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.598Z", "requestId": "82fedc41-f9b3-45c2-a16f-43a2f54fafc1"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.601Z", "requestId": "c205e74a-da7c-4e54-b089-12a60ea79e23"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.605Z", "requestId": "32a9f85f-eb8e-4c2a-8cc0-d74c4c881a82"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.609Z", "requestId": "2693c9a5-5da1-4151-aaa0-636d5f4390ac"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.612Z", "requestId": "63f870d3-512d-4c68-ac9b-b15aedd7e298"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/broadcasts", "timestamp": "2026-12-13T16:17:48.884Z", "requestId": "550e9f94-aa6d-48e8-85bd-04865804a1d3"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/broadcasts", "timestamp": "2026-12-13T16:17:48.913Z", "requestId": "ce35e38c-13b0-4002-b5af-8ac7c5d7b1dc"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/broadcasts", "timestamp": "2026-12-13T16:17:48.918Z", "requestId": "6b5c00f4-06be-4738-a0e6-3196835dbf64"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/broadcasts", "timestamp": "2026-12-13T16:17:48.879Z", "requestId": "8b6211eb-1d5d-468f-85db-c460bf18d65f"}
{"statusCode": 409, "error": "Conflict", "code": "BROADCAST_PIN_LIMIT_REACHED", "message": "This gym already has 3 pinned broadcasts. Unpin one first, or send this one without pinning.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts", "timestamp": "2026-12-13T16:17:43.956Z", "requestId": "a990a3ed-8122-42fc-af4f-c5c2c92ffd8c"}
{"statusCode": 409, "error": "Conflict", "code": "BROADCAST_DAILY_LIMIT_REACHED", "message": "This gym has already sent 10 broadcasts today. Try again tomorrow.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts", "timestamp": "2026-12-13T16:17:44.101Z", "requestId": "6e259580-1430-4eb3-8869-c098adb38c5c"}
```

## GET /gyms/{gymId}/broadcasts: Noticeboard

- **Method and path:** `GET /api/v1/gyms/{gymId}/broadcasts`
- **Access:** Anyone active in the gym: member, trainer or owner.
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
| `pinned` | string | No | everything | `true`: only current pins, at most 3, one page. `false`: everything else |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts?pinned=true HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "broadcastId": "fb0a3377-2ad2-41ce-9c81-aae186a1f22d",
      "title": "Gym closed on Sunday",
      "body": "We are closed this Sunday for maintenance.\nSee you on Monday!",
      "isPinned": true,
      "pinnedUntil": "2026-12-15T18:30:00.000Z",
      "recipientsCount": 5,
      "sentAt": "2026-12-13T16:17:43.886Z",
      "createdBy": {
        "userId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
        "name": "Asha Rao"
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
| `items[].broadcastId` | string, UUID | Broadcast id |
| `items[].title` | string | Title |
| `items[].body` | string | Text; may contain line breaks |
| `items[].isPinned` | boolean | Pinned right now |
| `items[].pinnedUntil` | string, ISO 8601 date-time in UTC, or null | When the pin ends (an IST midnight); null when not pinned |
| `items[].recipientsCount` | integer | Active people in the gym when it was sent, the owner included |
| `items[].sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `items[].createdBy` | object | Who sent it |
| `items[].createdBy.userId` | string, UUID | User id |
| `items[].createdBy.name` | string, or null | User name |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | pinned, limit or cursor breaks a rule |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "pinned", "message": "Invalid option: expected one of \"true\"|\"false\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts", "timestamp": "2026-12-13T16:17:43.915Z", "requestId": "2f814074-606f-4504-912f-808a87ccd5e0"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.613Z", "requestId": "3600d7c6-4d75-40a5-ad11-b98d75345192"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.614Z", "requestId": "7a9c1c6a-8e13-42f0-87af-941576389d50"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.616Z", "requestId": "a84e72f2-d0ab-423b-9745-362810a34699"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.619Z", "requestId": "5e33bfe0-d9d9-4a88-bee6-6ffbdc28ca60"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.623Z", "requestId": "808020dc-2d86-4f02-a412-6fedbfa835ba"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.626Z", "requestId": "ebbc8c9a-6602-4498-a9e5-e5843b4de253"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts", "timestamp": "2026-12-13T16:17:36.630Z", "requestId": "2226572c-74fe-4faa-9a89-a0b800d822d9"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/broadcasts", "timestamp": "2026-12-13T16:17:48.923Z", "requestId": "84f62d69-abea-45b2-87e0-c421f1f8c705"}
```

## POST /gyms/{gymId}/broadcasts/{broadcastId}/unpin: Unpin a broadcast

- **Method and path:** `POST /api/v1/gyms/{gymId}/broadcasts/{broadcastId}/unpin`
- **Access:** Owner of the gym.
- **What it does:** It stays on the noticeboard. No request body. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Removes the pin and writes `broadcast.unpinned`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `broadcastId` | string, UUID | Yes | Broadcast id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts/fb0a3377-2ad2-41ce-9c81-aae186a1f22d/unpin HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "broadcastId": "fb0a3377-2ad2-41ce-9c81-aae186a1f22d",
  "title": "Gym closed on Sunday",
  "body": "We are closed this Sunday for maintenance.\nSee you on Monday!",
  "isPinned": false,
  "pinnedUntil": null,
  "recipientsCount": 5,
  "sentAt": "2026-12-13T16:17:43.886Z",
  "createdBy": {
    "userId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
    "name": "Asha Rao"
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `broadcastId` | string, UUID | Broadcast id |
| `title` | string | Title |
| `body` | string | Text; may contain line breaks |
| `isPinned` | boolean | Pinned right now |
| `pinnedUntil` | string, ISO 8601 date-time in UTC, or null | When the pin ends (an IST midnight); null when not pinned |
| `recipientsCount` | integer | Active people in the gym when it was sent, the owner included |
| `sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `createdBy` | object | Who sent it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |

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
| 404 Not Found | `BROADCAST_NOT_FOUND` | No broadcast with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `BROADCAST_NOT_PINNED` | The broadcast is not pinned, or its pin has run out |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479/unpin", "timestamp": "2026-12-13T16:17:36.632Z", "requestId": "ff0f296b-0b76-4f90-91a7-7d8072c72dae"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479/unpin", "timestamp": "2026-12-13T16:17:36.633Z", "requestId": "dcc57680-a437-45cb-84cb-6bc4405ec025"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479/unpin", "timestamp": "2026-12-13T16:17:36.635Z", "requestId": "1c4b8cdf-86e0-4645-b514-be0449651338"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479/unpin", "timestamp": "2026-12-13T16:17:36.638Z", "requestId": "435e22ce-5d2c-41ee-9877-2ca0f3961b6f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479/unpin", "timestamp": "2026-12-13T16:17:36.641Z", "requestId": "48654276-245f-4d45-b1c2-b3e2430fed23"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479/unpin", "timestamp": "2026-12-13T16:17:36.645Z", "requestId": "84ecd046-8475-4cc3-b152-862cdcef5126"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479/unpin", "timestamp": "2026-12-13T16:17:36.649Z", "requestId": "101baa24-1642-4d71-92e9-47f7d189334e"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/broadcasts/00000000-0000-4000-8000-000000000000/unpin", "timestamp": "2026-12-13T16:17:48.966Z", "requestId": "b060b4a5-98ba-4a93-92be-9a44a2f9445d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/broadcasts/00000000-0000-4000-8000-000000000000/unpin", "timestamp": "2026-12-13T16:17:48.986Z", "requestId": "5dd11123-53be-4c3a-94dd-093391fa2166"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/broadcasts/00000000-0000-4000-8000-000000000000/unpin", "timestamp": "2026-12-13T16:17:48.991Z", "requestId": "4b96460d-06d1-4e72-bd86-45446040d5c6"}
{"statusCode": 404, "error": "Not Found", "code": "BROADCAST_NOT_FOUND", "message": "Broadcast not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts/00000000-0000-4000-8000-000000000000/unpin", "timestamp": "2026-12-13T16:17:43.982Z", "requestId": "781adba9-0fea-4582-89fe-63927b4efcea"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/broadcasts/00000000-0000-4000-8000-000000000000/unpin", "timestamp": "2026-12-13T16:17:48.960Z", "requestId": "5115bf22-3f1d-42b6-a4bf-356348174c44"}
{"statusCode": 409, "error": "Conflict", "code": "BROADCAST_NOT_PINNED", "message": "This broadcast is not pinned.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts/fb0a3377-2ad2-41ce-9c81-aae186a1f22d/unpin", "timestamp": "2026-12-13T16:17:43.974Z", "requestId": "b97ad197-4951-45d9-a32e-b12c07d28549"}
```

## DELETE /gyms/{gymId}/broadcasts/{broadcastId}: Delete a broadcast

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/broadcasts/{broadcastId}`
- **Access:** Owner of the gym.
- **What it does:** Removed from the noticeboard. Notifications already stored for members stay. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Deletes the broadcast and writes `broadcast.deleted`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `broadcastId` | string, UUID | Yes | Broadcast id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts/0f1fc41b-97f5-47fd-b260-6a48dcae65ab HTTP/1.1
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
| 404 Not Found | `BROADCAST_NOT_FOUND` | No broadcast with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479", "timestamp": "2026-12-13T16:17:36.650Z", "requestId": "4a166042-b976-4ac5-a43c-5e13473d7431"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479", "timestamp": "2026-12-13T16:17:36.651Z", "requestId": "f31510e6-e42c-4521-b833-87ae4ff2ab27"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479", "timestamp": "2026-12-13T16:17:36.653Z", "requestId": "07e27f86-c3da-455f-92c0-e73fa646bf64"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479", "timestamp": "2026-12-13T16:17:36.656Z", "requestId": "d0920454-2dd4-449d-a179-9dbdfe33cffe"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479", "timestamp": "2026-12-13T16:17:36.659Z", "requestId": "3ad11a12-edfa-4c3c-a68b-f21b4a35608e"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479", "timestamp": "2026-12-13T16:17:36.663Z", "requestId": "4bf49ccd-4500-43fd-ab5a-c69ae5ef258b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/broadcasts/f47ac10b-58cc-4372-a567-0e02b2c3d479", "timestamp": "2026-12-13T16:17:36.666Z", "requestId": "3459f778-6dae-4a0a-89c8-eec0a95c4ca6"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/broadcasts/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:49.002Z", "requestId": "49345aaf-8b67-47c2-a2fa-061c093cd4fc"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/broadcasts/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:49.022Z", "requestId": "440198a0-5365-40dc-a54a-b3c606768545"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/broadcasts/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:49.028Z", "requestId": "ab6fc5be-2ecd-4695-a796-7284c1f58f23"}
{"statusCode": 404, "error": "Not Found", "code": "BROADCAST_NOT_FOUND", "message": "Broadcast not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/broadcasts/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.997Z", "requestId": "f898a52e-26cc-49da-af23-f2cef1254954"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/broadcasts/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.996Z", "requestId": "ebeafc7b-7b8a-4dc5-8341-3e32a089aa4b"}
```

## GET /users/me/notifications: My notifications

- **Method and path:** `GET /api/v1/users/me/notifications`
- **Access:** Any signed-in user.
- **What it does:** Newest first. Types sent today: `BROADCAST`, `NEW_PLAN`, `JOIN_APPROVED` and `FEE_REMINDER`. The database also knows `FOLLOW`, `FOLLOW_REQUEST`, `LIKE`, `COMMENT`, `BADGE_EARNED`, `JOIN_REQUEST`, `TRAINER_INVITE` and `TRIAL_ENDING`, which nothing sends yet.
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
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. An unknown id answers an empty page |

**Request body**: none

**Example request**

```http
GET /api/v1/users/me/notifications?limit=4 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "id": "b3833510-4f9a-4117-9d98-7f53a6972f38",
      "type": "BROADCAST",
      "title": "Notice 1",
      "body": "Hello",
      "data": {
        "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
        "broadcastId": "0f1fc41b-97f5-47fd-b260-6a48dcae65ab"
      },
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "readAt": null,
      "createdAt": "2026-12-13T16:17:43.946Z"
    },
    {
      "id": "7d6abf19-a6d4-41eb-96b5-b16dd113c60c",
      "type": "BROADCAST",
      "title": "Notice 0",
      "body": "Hello",
      "data": {
        "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
        "broadcastId": "06962d75-4062-4aaf-aa64-2cc9f52ad51c"
      },
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "readAt": null,
      "createdAt": "2026-12-13T16:17:43.930Z"
    },
    {
      "id": "43687ac1-79ac-4580-911f-cafedc6805b1",
      "type": "BROADCAST",
      "title": "Gym closed on Sunday",
      "body": "We are closed this Sunday for maintenance.\nSee you on Monday!",
      "data": {
        "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
        "broadcastId": "fb0a3377-2ad2-41ce-9c81-aae186a1f22d"
      },
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "readAt": null,
      "createdAt": "2026-12-13T16:17:43.898Z"
    },
    {
      "id": "b2e9631a-d8b3-4f0a-b259-ec5ba0cf3ffa",
      "type": "NEW_PLAN",
      "title": "New plan assigned",
      "body": "Your workout and diet plans are ready.",
      "data": {
        "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
        "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85"
      },
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "readAt": null,
      "createdAt": "2026-12-13T16:17:43.690Z"
    }
  ],
  "nextCursor": "b2e9631a-d8b3-4f0a-b259-ec5ba0cf3ffa"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].id` | string, UUID | Notification id |
| `items[].type` | string: BROADCAST, NEW_PLAN, JOIN_APPROVED or FEE_REMINDER | Type |
| `items[].title` | string | Title |
| `items[].body` | string, or null | Text |
| `items[].data` | object, or null | Ids for opening the right screen |
| `items[].data.gymId` | string, UUID | All four types |
| `items[].data.broadcastId` | string, UUID | BROADCAST only |
| `items[].data.memberId` | string, UUID | NEW_PLAN and JOIN_APPROVED only |
| `items[].data.feeId` | string, UUID | FEE_REMINDER only |
| `items[].gymId` | string, UUID, or null | Gym id |
| `items[].readAt` | string, ISO 8601 date-time in UTC, or null | When read |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | When sent |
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

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "limit", "message": "Invalid input: expected number, received NaN"}], "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:44.174Z", "requestId": "81f1e4a1-1972-489a-8d51-8ca7712d505c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:36.782Z", "requestId": "1409abe8-1970-4326-b30d-ff675401537f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:36.784Z", "requestId": "459988e2-c84d-40a0-b32f-df9efaa500d8"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:36.786Z", "requestId": "6d4135c0-2edb-4d82-afc1-6b2c771f091d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:36.790Z", "requestId": "b18c4977-80de-48d8-8316-432d890a085d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:36.794Z", "requestId": "8b30445d-0394-4952-a1a2-d728935934b9"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:36.799Z", "requestId": "a4832852-d038-4474-b576-42d0358811bb"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/notifications", "timestamp": "2026-12-13T16:17:36.804Z", "requestId": "40937b0f-4876-492e-b7b3-1166812a1cad"}
```

## PATCH /users/me/notifications/{notificationId}/read: Mark a notification as read

- **Method and path:** `PATCH /api/v1/users/me/notifications/{notificationId}/read`
- **Access:** Any signed-in user.
- **What it does:** Never answers 404: `updated` is false when it was already read, is unknown, or belongs to someone else. No request body.
- **Database:** Sets `readAt`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `notificationId` | string, UUID | Yes | Notification id. A value that is not a UUID answers `updated: false` |

**Query parameters**: none

**Request body**: none

**Example request (Marked as read)**

```http
PATCH /api/v1/users/me/notifications/b3833510-4f9a-4117-9d98-7f53a6972f38/read HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Marked as read):** `200 OK`

```json
{
  "updated": true
}
```

**Example request (Already read, unknown, or not yours)**

```http
PATCH /api/v1/users/me/notifications/b3833510-4f9a-4117-9d98-7f53a6972f38/read HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Already read, unknown, or not yours):** `200 OK`

```json
{
  "updated": false
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `updated` | boolean | true when this call marked it |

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
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/notifications/16fd2706-8baf-433b-82eb-8c7fada847da/read", "timestamp": "2026-12-13T16:17:36.805Z", "requestId": "c100fe87-d2e0-4918-aaa4-b2d2c8452af5"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/notifications/16fd2706-8baf-433b-82eb-8c7fada847da/read", "timestamp": "2026-12-13T16:17:36.806Z", "requestId": "6767f893-86a9-459f-8bae-e9e687eb4430"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/notifications/16fd2706-8baf-433b-82eb-8c7fada847da/read", "timestamp": "2026-12-13T16:17:36.808Z", "requestId": "3c55be5f-4e50-40cb-aebc-fecbe7db7618"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/notifications/16fd2706-8baf-433b-82eb-8c7fada847da/read", "timestamp": "2026-12-13T16:17:36.811Z", "requestId": "096d15f6-ba2e-4229-9590-dbb0c1204bbe"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/notifications/16fd2706-8baf-433b-82eb-8c7fada847da/read", "timestamp": "2026-12-13T16:17:36.816Z", "requestId": "d09b1dca-f099-4a1f-80ff-7409f03fb7eb"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/notifications/16fd2706-8baf-433b-82eb-8c7fada847da/read", "timestamp": "2026-12-13T16:17:36.821Z", "requestId": "80610cfc-813a-40dc-931b-0564245839f0"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/notifications/16fd2706-8baf-433b-82eb-8c7fada847da/read", "timestamp": "2026-12-13T16:17:36.825Z", "requestId": "0e646908-c430-4c43-ba36-76d39e24c2d2"}
```

## GET /users/me/notification-settings: What reaches me

What may buzz the phone or arrive by email. Everything is on until it is switched off, and the list in the app always has everything.

| Switch | Covers |
|---|---|
| `pushFriends` | FOLLOW, FOLLOW_REQUEST, LIKE, COMMENT, CHEER, FRIEND_POST, BUDDY_INVITE, BUDDY_UPDATE, CHALLENGE_INVITE, CHALLENGE_UPDATE, CIRCLE_INVITE, CIRCLE_UPDATE, MESSAGE |
| `pushGym` | BROADCAST, NEW_PLAN, JOIN_REQUEST (to owners), JOIN_APPROVED, LIFT_REVIEWED |
| `pushFees` | FEE_REMINDER, PAYMENT_RECEIVED |
| `pushReminders` | STREAK_REMINDER, BADGE_EARNED, BUDDY_REMINDER |
| `emailFees` | Fee reminders and receipts |
| `emailGym` | Approved membership and pinned notices |
| `emailFriends` | New followers and requests not yet seen in the app, in one email an evening; streak-together invites and challenges right away |
| `emailStreaks` | "Your streak ends tonight", alone or together, once a streak is 7 days or longer |
| `quietHours` | On by default: from 22:00 to 08:00 IST every push arrives without a sound or pop-up |

Who may push is chosen separately with `GET` and `PUT /users/me/alerts`: `people` (those I follow) and `communities` (my gyms), each `{ "mode": "EVERYONE" \| "CHOSEN" \| "NONE", "chosen": [ids] }`. Muted ones still appear in the app.

Likes of one post share one notification ("Aman and 4 others like your post") and push at most once an hour; comments on one post likewise push once an hour. Emails need `RESEND_API_KEY` and `EMAIL_FROM` on the server, and end with a link (`/email/stop/...`) that turns their switch off without signing in.

**Success response** `200 OK`

```json
{
  "pushFriends": true,
  "pushGym": true,
  "pushFees": true,
  "pushReminders": true,
  "emailFees": true,
  "emailGym": true,
  "emailFriends": true,
  "emailStreaks": true,
  "quietHours": true
}
```

## PATCH /users/me/notification-settings: Change what reaches me

Any of the switches. Errors: `VALIDATION_FAILED` (400) for an unknown field or an empty body.

**Request body**

```json
{
  "pushFriends": false
}
```

**Success response** `200 OK`

```json
{
  "pushFriends": false,
  "pushGym": true,
  "pushFees": true,
  "pushReminders": true,
  "emailFees": true,
  "emailGym": true,
  "emailFriends": true,
  "emailStreaks": true,
  "quietHours": true
}
```

## POST /users/me/device-tokens: Register for push

- **Method and path:** `POST /api/v1/users/me/device-tokens`
- **Access:** Any signed-in user.
- **What it does:** Call it after sign-in and whenever Expo gives the app a new token. A token belongs to the last user who registered it.
- **Database:** Creates the device token, or moves it to this user.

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
| `token` | string | Yes | none | 20 to 512 characters: `ExponentPushToken[` or `ExpoPushToken[`, characters, `]` |
| `platform` | string | Yes | none | `ios` or `android` |
| `channels` | boolean | No | false | `true` when the app has made the Android channels `friends`, `gym`, `fees`, `reminders` and `quiet`. Without it pushes use the default channel |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/users/me/device-tokens HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "token": "ExponentPushToken[xK3mP9vQ2wR7tY5uN8bL1c]",
  "platform": "android",
  "channels": true
}
```

**Success response:** `201 Created`

```json
{
  "registered": true
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `registered` | boolean: true | Saved |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | Not an Expo push token, or the platform is not ios or android |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "token", "message": "Too small: expected string to have >=20 characters"}, {"field": "token", "message": "token must be an Expo push token"}, {"field": "platform", "message": "Invalid option: expected one of \"ios\"|\"android\""}], "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:44.196Z", "requestId": "8897dcd0-33d2-4305-9926-113039914c02"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.826Z", "requestId": "f9735772-5288-445c-b027-f59064f3c3ae"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.828Z", "requestId": "c14a09de-8993-48e8-ab2f-6f7b4c985d71"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.829Z", "requestId": "15c66501-c623-44ea-8c34-20226e0e8c49"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.833Z", "requestId": "e25a5b98-d98c-4c84-9985-a45835fe3ece"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.839Z", "requestId": "9503076e-9f2a-4874-bded-7c5ac58f05e1"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.842Z", "requestId": "c9af0d74-c690-4f3a-aac0-93c7c8d18237"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.846Z", "requestId": "aff0296e-75b0-4fa0-a8f6-f17232a70586"}
```

## DELETE /users/me/device-tokens: Stop push on this device

- **Method and path:** `DELETE /api/v1/users/me/device-tokens`
- **Access:** Any signed-in user.
- **What it does:** Call it before signing out. This DELETE has a JSON body.
- **Database:** Deletes the device token.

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
| `token` | string | Yes | none | The registered token; same format |

Unknown fields are ignored.

**Example request**

```http
DELETE /api/v1/users/me/device-tokens HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "token": "ExponentPushToken[xK3mP9vQ2wR7tY5uN8bL1c]"
}
```

**Success response:** `200 OK`

```json
{
  "removed": true
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `removed` | boolean | false when the token was not registered to this user |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | token is missing or not an Expo push token |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "token", "message": "Invalid input: expected string, received undefined"}], "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:44.206Z", "requestId": "5e03c705-2cd6-48b8-aec4-26f1f4be7fda"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.848Z", "requestId": "24022b23-d4b6-4c98-8eea-87c4e78c2655"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.849Z", "requestId": "f877cf11-0129-4586-862f-f49f4438583d"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.854Z", "requestId": "ad559b2a-7b0e-400c-b3ca-678ff5f9933b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.858Z", "requestId": "e58b4670-2929-49d5-bd7b-eb566de30094"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.861Z", "requestId": "a1d1acd3-61c9-4e8c-b172-6f70780751bd"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.866Z", "requestId": "5857d5f9-9d19-4566-9457-8ce613e9a2d7"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/device-tokens", "timestamp": "2026-12-13T16:17:36.871Z", "requestId": "280ea3cc-141f-433b-b779-4bcf0764e236"}
```

## GET /gyms/{gymId}/reminders/settings: Reminder settings

- **Method and path:** `GET /api/v1/gyms/{gymId}/reminders/settings`
- **Access:** Owner of the gym.
- **What it does:** The schedule, whether this server can send WhatsApp messages, and this month's usage. Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/settings HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "whatsappEnabled": true,
  "remindBeforeDays": 3,
  "remindOnDueDate": true,
  "remindWhenOverdue": true,
  "overdueRepeatEveryDays": 3,
  "maxOverdueReminders": 3,
  "available": true,
  "unavailableReason": null,
  "usage": {
    "month": "2026-12",
    "limit": 1000,
    "used": 0,
    "failed": 0,
    "remaining": 1000
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `whatsappEnabled` | boolean | WhatsApp reminders are on for this gym |
| `remindBeforeDays` | integer | Days before the due date; 0 is off |
| `remindOnDueDate` | boolean | Remind on the due date |
| `remindWhenOverdue` | boolean | Remind after the due date |
| `overdueRepeatEveryDays` | integer | Days between overdue reminders |
| `maxOverdueReminders` | integer | How many overdue reminders at most; 0 is off |
| `available` | boolean | This server can send WhatsApp reminders now |
| `unavailableReason` | string: PROVIDER_UNAVAILABLE, TEMPLATES_NOT_APPROVED or TEMPLATES_AMBIGUOUS, or null | Why not |
| `usage` | object | WhatsApp messages this IST month |
| `usage.month` | string, YYYY-MM | Month |
| `usage.limit` | integer | Monthly allowance |
| `usage.used` | integer | Sent or reserved |
| `usage.remaining` | integer | Left |
| `usage.failed` | integer | Failed messages |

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
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.668Z", "requestId": "b0b7c612-2493-429b-9c66-2916fcb9665c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.670Z", "requestId": "97819608-ff16-446c-bf48-3493cb9879d6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.672Z", "requestId": "5eca5b98-b68f-4f82-b805-b08c157b7418"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.676Z", "requestId": "c7154127-00c1-4e8a-9721-44d03c930a42"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.679Z", "requestId": "91d2b9dd-e226-4abc-96b1-360078a76ddc"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.682Z", "requestId": "354ae336-25ff-4bc5-91d2-4a4fd2bc8ae5"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.686Z", "requestId": "bb2bc958-5dfc-4566-875e-075bb0253aa0"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/settings", "timestamp": "2026-12-13T16:17:49.038Z", "requestId": "f92ad740-5d9b-42a1-8e9e-ebc55e35d980"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/settings", "timestamp": "2026-12-13T16:17:49.032Z", "requestId": "8a9b172c-e243-448d-ad3f-741e73be8614"}
```

## PATCH /gyms/{gymId}/reminders/settings: Change the reminder schedule

- **Method and path:** `PATCH /api/v1/gyms/{gymId}/reminders/settings`
- **Access:** Owner of the gym.
- **What it does:** Send only the fields to change. The schedule is used for both WhatsApp and in-app reminders. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Updates the settings and writes `reminder_settings.updated`. Nothing is written when no value changes.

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
| `remindBeforeDays` | integer | No | none (a new gym has 3) | 0 to 7; 0 is off |
| `remindOnDueDate` | boolean | No | none (a new gym has true) | `true` or `false` |
| `remindWhenOverdue` | boolean | No | none (a new gym has true) | `true` or `false` |
| `overdueRepeatEveryDays` | integer | No | none (a new gym has 3) | 1 to 14 |
| `maxOverdueReminders` | integer | No | none (a new gym has 3) | 0 to 5; 0 is off |

Unknown fields are refused, including `whatsappEnabled`: use enable and disable. At least one field is required.

**Example request**

```http
PATCH /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/settings HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "remindBeforeDays": 2,
  "overdueRepeatEveryDays": 2
}
```

**Success response:** `200 OK`

```json
{
  "whatsappEnabled": true,
  "remindBeforeDays": 2,
  "remindOnDueDate": true,
  "remindWhenOverdue": true,
  "overdueRepeatEveryDays": 2,
  "maxOverdueReminders": 3,
  "available": true,
  "unavailableReason": null,
  "usage": {
    "month": "2026-12",
    "limit": 1000,
    "used": 0,
    "failed": 0,
    "remaining": 1000
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `whatsappEnabled` | boolean | WhatsApp reminders are on for this gym |
| `remindBeforeDays` | integer | Days before the due date; 0 is off |
| `remindOnDueDate` | boolean | Remind on the due date |
| `remindWhenOverdue` | boolean | Remind after the due date |
| `overdueRepeatEveryDays` | integer | Days between overdue reminders |
| `maxOverdueReminders` | integer | How many overdue reminders at most; 0 is off |
| `available` | boolean | This server can send WhatsApp reminders now |
| `unavailableReason` | string: PROVIDER_UNAVAILABLE, TEMPLATES_NOT_APPROVED or TEMPLATES_AMBIGUOUS, or null | Why not |
| `usage` | object | WhatsApp messages this IST month |
| `usage.month` | string, YYYY-MM | Month |
| `usage.limit` | integer | Monthly allowance |
| `usage.used` | integer | Sent or reserved |
| `usage.remaining` | integer | Left |
| `usage.failed` | integer | Failed messages |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | An unknown field (whatsappEnabled is one), an empty body, or a number out of range |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "remindBeforeDays", "message": "remindBeforeDays can be at most 7"}, {"message": "Unrecognized key: \"whatsappEnabled\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/settings", "timestamp": "2026-12-13T16:17:44.351Z", "requestId": "3592bc5f-8c6b-465a-be41-6d4bab3d6dc3"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.687Z", "requestId": "169d8ee8-41f4-41fa-8987-9b1b36a50088"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.688Z", "requestId": "ec3c78ca-5ea2-4d58-b58a-ed6072d47342"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.690Z", "requestId": "2914a52a-2b80-443f-99f0-9269c44104df"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.693Z", "requestId": "b703f9df-0140-4086-8ab8-15828d81d5ac"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.697Z", "requestId": "50ce88dc-0bc1-4d68-bf70-20b977ccba29"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.700Z", "requestId": "44d863ee-bba9-48b8-8b94-aeb08c2eb73d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/settings", "timestamp": "2026-12-13T16:17:36.704Z", "requestId": "6317e9d3-ca48-465c-8ef0-75dff8e0e2f0"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/settings", "timestamp": "2026-12-13T16:17:49.082Z", "requestId": "67e460f9-6ae3-4678-a8b9-71ed3da6ba9b"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/reminders/settings", "timestamp": "2026-12-13T16:17:49.104Z", "requestId": "e5adbff1-7a95-479e-a588-6cb445d0a7b2"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/reminders/settings", "timestamp": "2026-12-13T16:17:49.110Z", "requestId": "66946741-6958-4b5d-bd28-3a069b04c666"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/settings", "timestamp": "2026-12-13T16:17:49.076Z", "requestId": "8c213a6c-c6dc-4316-a317-64faa4a83de6"}
```

## POST /gyms/{gymId}/reminders/enable: Turn WhatsApp reminders on

- **Method and path:** `POST /api/v1/gyms/{gymId}/reminders/enable`
- **Access:** Owner of the gym.
- **What it does:** Needs a WhatsApp provider and approved templates on the server. No real provider is connected yet, so production answers `WHATSAPP_PROVIDER_UNAVAILABLE`. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Turns reminders on and writes `reminder_settings.enabled`. Nothing is written when already on.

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
| `confirm` | boolean | Yes | none | Must be `true` |

Unknown fields are refused.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/enable HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "confirm": true
}
```

**Success response:** `200 OK`

```json
{
  "whatsappEnabled": true,
  "remindBeforeDays": 3,
  "remindOnDueDate": true,
  "remindWhenOverdue": true,
  "overdueRepeatEveryDays": 3,
  "maxOverdueReminders": 3,
  "available": true,
  "unavailableReason": null,
  "usage": {
    "month": "2026-12",
    "limit": 1000,
    "used": 0,
    "failed": 0,
    "remaining": 1000
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `whatsappEnabled` | boolean | WhatsApp reminders are on for this gym |
| `remindBeforeDays` | integer | Days before the due date; 0 is off |
| `remindOnDueDate` | boolean | Remind on the due date |
| `remindWhenOverdue` | boolean | Remind after the due date |
| `overdueRepeatEveryDays` | integer | Days between overdue reminders |
| `maxOverdueReminders` | integer | How many overdue reminders at most; 0 is off |
| `available` | boolean | This server can send WhatsApp reminders now |
| `unavailableReason` | string: PROVIDER_UNAVAILABLE, TEMPLATES_NOT_APPROVED or TEMPLATES_AMBIGUOUS, or null | Why not |
| `usage` | object | WhatsApp messages this IST month |
| `usage.month` | string, YYYY-MM | Month |
| `usage.limit` | integer | Monthly allowance |
| `usage.used` | integer | Sent or reserved |
| `usage.remaining` | integer | Left |
| `usage.failed` | integer | Failed messages |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | confirm is not true |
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
| 409 Conflict | `WHATSAPP_TEMPLATES_NOT_APPROVED` | A reminder type has no approved English utility template |
| 409 Conflict | `WHATSAPP_PROVIDER_UNAVAILABLE` | WHATSAPP_PROVIDER is disabled on this server (the only production option today) |
| 409 Conflict | `WHATSAPP_TEMPLATES_AMBIGUOUS` | A reminder type has more than one approved template, or two types share one |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "confirm", "message": "Send confirm: true to turn on WhatsApp fee reminders"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/enable", "timestamp": "2026-12-13T16:17:44.356Z", "requestId": "5103bb24-6407-49eb-935d-4414f0c52c77"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/enable", "timestamp": "2026-12-13T16:17:36.705Z", "requestId": "70b8c49d-0a27-46da-9825-2ea19c1296fc"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/enable", "timestamp": "2026-12-13T16:17:36.706Z", "requestId": "67cb6c0f-0fe0-4216-a13f-ffc31bdc6405"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/enable", "timestamp": "2026-12-13T16:17:36.708Z", "requestId": "f5936def-d4c5-4e52-bac6-e43d7d9881a5"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/enable", "timestamp": "2026-12-13T16:17:36.711Z", "requestId": "c3e4cc20-28b5-4029-8742-446d3bfdf159"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/enable", "timestamp": "2026-12-13T16:17:36.715Z", "requestId": "7bd54d33-f7c8-4f7a-9ef6-08e3cdf3f7e6"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/enable", "timestamp": "2026-12-13T16:17:36.718Z", "requestId": "2eacd90d-68f6-4297-916f-3cf4577365b8"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/enable", "timestamp": "2026-12-13T16:17:36.722Z", "requestId": "78efdcd8-0dde-461a-af41-d8d83a16faab"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/enable", "timestamp": "2026-12-13T16:17:49.120Z", "requestId": "973c1334-2f19-4495-b2a4-a6ec59384186"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/reminders/enable", "timestamp": "2026-12-13T16:17:49.138Z", "requestId": "e8d8c890-4b87-438a-880e-83b532f5e2ed"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/reminders/enable", "timestamp": "2026-12-13T16:17:49.144Z", "requestId": "c4baa408-a5ed-4f16-91d3-53c82bc0cd78"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/enable", "timestamp": "2026-12-13T16:17:49.115Z", "requestId": "284a7f57-1d0c-4f95-bfd5-6154d7f51c21"}
{"statusCode": 409, "error": "Conflict", "code": "WHATSAPP_TEMPLATES_NOT_APPROVED", "message": "The WhatsApp reminder messages have not been approved yet.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/enable", "timestamp": "2026-12-13T16:17:44.367Z", "requestId": "29672690-3199-470e-906f-fd53c757232e"}
{"statusCode": 409, "error": "Conflict", "code": "WHATSAPP_PROVIDER_UNAVAILABLE", "message": "WhatsApp messages are not available on this server yet.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/enable", "timestamp": "2026-12-13T16:17:44.380Z", "requestId": "8553fb26-3128-440d-b140-52b66dba7261"}
{"statusCode": 409, "error": "Conflict", "code": "WHATSAPP_TEMPLATES_AMBIGUOUS", "message": "The WhatsApp reminder messages are set up more than once. Contact support.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/enable", "timestamp": "2026-12-13T16:17:45.429Z", "requestId": "dc49ae9b-9698-40d9-a819-e969b909d93a"}
```

## POST /gyms/{gymId}/reminders/disable: Turn WhatsApp reminders off

- **Method and path:** `POST /api/v1/gyms/{gymId}/reminders/disable`
- **Access:** Owner of the gym.
- **What it does:** Affects WhatsApp only: in-app reminders depend on the server setting FEE_REMINDERS_JOB_ENABLED. No request body. Works in read-only and suspended gyms.
- **Database:** Turns reminders off and writes `reminder_settings.disabled`. Nothing is written when already off.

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
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/disable HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "whatsappEnabled": false,
  "remindBeforeDays": 2,
  "remindOnDueDate": true,
  "remindWhenOverdue": true,
  "overdueRepeatEveryDays": 2,
  "maxOverdueReminders": 3,
  "available": false,
  "unavailableReason": "TEMPLATES_AMBIGUOUS",
  "usage": {
    "month": "2026-12",
    "limit": 1000,
    "used": 0,
    "failed": 0,
    "remaining": 1000
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `whatsappEnabled` | boolean | WhatsApp reminders are on for this gym |
| `remindBeforeDays` | integer | Days before the due date; 0 is off |
| `remindOnDueDate` | boolean | Remind on the due date |
| `remindWhenOverdue` | boolean | Remind after the due date |
| `overdueRepeatEveryDays` | integer | Days between overdue reminders |
| `maxOverdueReminders` | integer | How many overdue reminders at most; 0 is off |
| `available` | boolean | This server can send WhatsApp reminders now |
| `unavailableReason` | string: PROVIDER_UNAVAILABLE, TEMPLATES_NOT_APPROVED or TEMPLATES_AMBIGUOUS, or null | Why not |
| `usage` | object | WhatsApp messages this IST month |
| `usage.month` | string, YYYY-MM | Month |
| `usage.limit` | integer | Monthly allowance |
| `usage.used` | integer | Sent or reserved |
| `usage.remaining` | integer | Left |
| `usage.failed` | integer | Failed messages |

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
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/disable", "timestamp": "2026-12-13T16:17:36.723Z", "requestId": "5d222c90-54cd-42d1-b4bf-421195f6a13f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/disable", "timestamp": "2026-12-13T16:17:36.724Z", "requestId": "2b1a48a3-de6d-4425-bab4-f8ce34db4842"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/disable", "timestamp": "2026-12-13T16:17:36.726Z", "requestId": "db91a99b-0bab-4224-b0fe-20c96dfa24a5"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/disable", "timestamp": "2026-12-13T16:17:36.729Z", "requestId": "8383fd68-5929-4925-a5f3-24b5b39bdbf9"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/disable", "timestamp": "2026-12-13T16:17:36.733Z", "requestId": "6f51234f-46f8-4280-963a-925ccb7b83fe"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/disable", "timestamp": "2026-12-13T16:17:36.737Z", "requestId": "f12c5e31-3364-4bcc-81d6-96ae2d4bb40c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/disable", "timestamp": "2026-12-13T16:17:36.741Z", "requestId": "954ccaf3-1622-49ed-9437-9670823c34ab"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/disable", "timestamp": "2026-12-13T16:17:49.155Z", "requestId": "9076a3de-44b5-4dec-b358-7746d3f8da2e"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/disable", "timestamp": "2026-12-13T16:17:49.149Z", "requestId": "5dc9bba0-d4a4-4f82-be8a-532fe702375f"}
```

## GET /gyms/{gymId}/reminders/history: WhatsApp reminder history

- **Method and path:** `GET /api/v1/gyms/{gymId}/reminders/history`
- **Access:** Owner of the gym.
- **What it does:** Newest first, WhatsApp only. Phone numbers are never returned. Works in read-only and suspended gyms.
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
| `from` | string, YYYY-MM-DD | No | none | First reminder date |
| `to` | string, YYYY-MM-DD | No | none | Last reminder date; not before `from`; at most 92 days including both ends |
| `status` | string | No | all | `QUEUED`, `SENDING`, `SENT` or `FAILED`; any case |
| `memberId` | string, UUID | No | all members | One member |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/history?from=2026-11-13&to=2026-12-13&limit=50 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "id": "a622d046-6379-4a3a-857b-077a662961d1",
      "type": "FEE_REMINDER_OVERDUE",
      "status": "SENT",
      "reminderDate": "2026-12-12",
      "queuedAt": "2026-12-12T16:17:45.059Z",
      "sentAt": "2026-12-12T16:17:47.059Z",
      "failedAt": null,
      "outcome": null,
      "member": {
        "id": "1863af0b-5c0c-4539-91d1-42160769ef85",
        "name": "Rohan Verma"
      },
      "fee": {
        "id": "81505ae3-e317-41e0-9827-31774620ee80",
        "dueDate": "2026-12-07"
      }
    },
    {
      "id": "f7f75ecd-988e-4dac-8498-449bbe2d3ef0",
      "type": "FEE_REMINDER_DUE",
      "status": "FAILED",
      "reminderDate": "2026-12-07",
      "queuedAt": "2026-12-07T16:17:45.059Z",
      "sentAt": null,
      "failedAt": "2026-12-07T16:17:48.059Z",
      "outcome": "CANCELLED_NO_CONSENT",
      "member": {
        "id": "1863af0b-5c0c-4539-91d1-42160769ef85",
        "name": "Rohan Verma"
      },
      "fee": {
        "id": "81505ae3-e317-41e0-9827-31774620ee80",
        "dueDate": "2026-12-07"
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
| `items[].id` | string, UUID | Message id |
| `items[].type` | string: FEE_REMINDER_BEFORE, FEE_REMINDER_DUE or FEE_REMINDER_OVERDUE | Type |
| `items[].status` | string: QUEUED, SENDING, SENT or FAILED | Status |
| `items[].reminderDate` | string, YYYY-MM-DD (IST calendar day), or null | The day it was for |
| `items[].queuedAt` | string, ISO 8601 date-time in UTC | Queued |
| `items[].sentAt` | string, ISO 8601 date-time in UTC, or null | Only for SENT |
| `items[].failedAt` | string, ISO 8601 date-time in UTC, or null | Only for FAILED |
| `items[].outcome` | string, or null | `CANCELLED_` and a skip reason, `EXPIRED`, `UNKNOWN_OUTCOME`, or the provider's error code |
| `items[].member` | object, or null | Member |
| `items[].member.id` | string, UUID | Membership id |
| `items[].member.name` | string, or null | Name |
| `items[].fee` | object, or null | Fee |
| `items[].fee.id` | string, UUID | Fee id |
| `items[].fee.dueDate` | string, YYYY-MM-DD (IST calendar day) | Due date |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A filter breaks a rule, or the range is over 92 days |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "to", "message": "\"from\" and \"to\" can be at most 92 days apart"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/history", "timestamp": "2026-12-13T16:17:45.243Z", "requestId": "694ad573-ba9f-42e1-9bc2-cbcb5e0fdc29"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/history", "timestamp": "2026-12-13T16:17:36.742Z", "requestId": "96f29b4e-6a59-4f27-bf59-5a33f579ec3c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/history", "timestamp": "2026-12-13T16:17:36.743Z", "requestId": "83a2a99a-fd4a-493b-ad09-9d6700e4264d"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/history", "timestamp": "2026-12-13T16:17:36.745Z", "requestId": "b5e2d771-2d34-41dc-b362-b9e79e68fd54"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/history", "timestamp": "2026-12-13T16:17:36.748Z", "requestId": "ced1f136-6e93-42a9-80f7-e3cc40948233"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/history", "timestamp": "2026-12-13T16:17:36.752Z", "requestId": "8a75f8d1-61f6-4c22-8029-a630809332cf"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/history", "timestamp": "2026-12-13T16:17:36.756Z", "requestId": "a7b2ad65-5fa3-4253-87e5-5a2f95b7916d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/history", "timestamp": "2026-12-13T16:17:36.759Z", "requestId": "7bee6fe0-9e1c-412b-97ec-6c702cc67720"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/history", "timestamp": "2026-12-13T16:17:49.211Z", "requestId": "03da6942-6bf4-437b-8c4f-28784fe74929"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/history", "timestamp": "2026-12-13T16:17:49.204Z", "requestId": "f22709dd-a381-4823-8a03-35223b9ab872"}
```

## GET /gyms/{gymId}/reminders/preview: What today's WhatsApp run would do

- **Method and path:** `GET /api/v1/gyms/{gymId}/reminders/preview`
- **Access:** Owner of the gym.
- **What it does:** Counts only. While reminders are off, it shows what turning them on would do. Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/reminders/preview HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "date": "2026-12-13",
  "whatsappEnabled": true,
  "available": true,
  "unavailableReason": null,
  "queuedToday": false,
  "wouldQueue": 1,
  "byType": {
    "FEE_REMINDER_BEFORE": 0,
    "FEE_REMINDER_DUE": 0,
    "FEE_REMINDER_OVERDUE": 1
  },
  "skipped": {},
  "usage": {
    "month": "2026-12",
    "limit": 1000,
    "used": 0,
    "remaining": 1000
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `date` | string, YYYY-MM-DD (IST calendar day) | Today |
| `whatsappEnabled` | boolean | Reminders are on |
| `available` | boolean | This server can send |
| `unavailableReason` | string: PROVIDER_UNAVAILABLE, TEMPLATES_NOT_APPROVED or TEMPLATES_AMBIGUOUS, or null | Why not |
| `queuedToday` | boolean | Today's run already queued this gym |
| `wouldQueue` | integer | Reminders to send |
| `byType` | object | The same, per type |
| `byType.FEE_REMINDER_BEFORE` | integer | Before the due date |
| `byType.FEE_REMINDER_DUE` | integer | On the due date |
| `byType.FEE_REMINDER_OVERDUE` | integer | Overdue |
| `skipped` | object | Count per reason; only reasons that occur. Keys: GYM_NOT_ENABLED, GYM_NOT_ALLOWED, NOT_ACTIVE_MEMBER, NO_ACCOUNT, NO_CONSENT, ACCOUNT_INACTIVE, PHONE_NOT_VERIFIED, NO_DATE_OF_BIRTH, UNDER_18, ALREADY_SENT, MEMBER_DAILY_LIMIT, QUOTA_EXCEEDED |
| `usage` | object | WhatsApp messages this IST month |
| `usage.month` | string, YYYY-MM | Month |
| `usage.limit` | integer | Monthly allowance |
| `usage.used` | integer | Sent or reserved |
| `usage.remaining` | integer | Left |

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
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/preview", "timestamp": "2026-12-13T16:17:36.761Z", "requestId": "d119e0a1-15e5-4674-9abb-42f1d0664a73"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/preview", "timestamp": "2026-12-13T16:17:36.762Z", "requestId": "baee49d8-95db-4a33-861a-4e106ab889fa"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/preview", "timestamp": "2026-12-13T16:17:36.764Z", "requestId": "32e95ea6-1c98-488b-a073-2b40511dc88d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/preview", "timestamp": "2026-12-13T16:17:36.767Z", "requestId": "1e000a46-ab92-4286-b8e1-f28fbd076628"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/preview", "timestamp": "2026-12-13T16:17:36.771Z", "requestId": "a68420fa-197f-4726-91b9-67211510ac13"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/preview", "timestamp": "2026-12-13T16:17:36.776Z", "requestId": "012204b5-a925-4246-8c39-2e390d183961"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/reminders/preview", "timestamp": "2026-12-13T16:17:36.780Z", "requestId": "3906c227-39fa-41f4-a5c6-fb623bccbab6"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/preview", "timestamp": "2026-12-13T16:17:49.251Z", "requestId": "8e66189f-bcc3-4627-9296-a2567dcc6a59"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/reminders/preview", "timestamp": "2026-12-13T16:17:49.245Z", "requestId": "50bf83ec-ef26-447a-83ca-ebcf61c62631"}
```
