# Check-ins and streaks

QR check-ins, manual check-ins, voids, attendance and streaks. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`GET /gyms/{gymId}/check-in-qr`](#get-gymsgymidcheck-in-qr-current-qr-code-for-the-gym-screen) | Current QR code for the gym screen | Owner of the gym |
| [`POST /gyms/{gymId}/check-ins`](#post-gymsgymidcheck-ins-check-in-with-the-gym-qr) | Check in with the gym QR | Active member of the gym (the MEMBER role) with a completed profile. An owner must also join their own gym as a member |
| [`POST /gyms/{gymId}/members/{memberId}/check-ins`](#post-gymsgymidmembersmemberidcheck-ins-mark-a-member-present) | Mark a member present | Owner of the gym |
| [`POST /gyms/{gymId}/check-ins/{checkInId}/void`](#post-gymsgymidcheck-inscheckinidvoid-void-a-check-in) | Void a check-in | Owner of the gym |
| [`GET /gyms/{gymId}/check-ins`](#get-gymsgymidcheck-ins-attendance-for-one-day) | Attendance for one day | Owner of the gym |
| [`GET /users/me/streak`](#get-usersmestreak-my-streak-and-badges) | My streak and badges | Any signed-in user |
| [`GET /users/me/check-ins`](#get-usersmecheck-ins-my-check-ins) | My check-ins | Any signed-in user |

The full rules are in [10-engine-specifications.md](10-engine-specifications.md).

## GET /gyms/{gymId}/check-in-qr: Current QR code for the gym screen

- **Method and path:** `GET /api/v1/gyms/{gymId}/check-in-qr`
- **Access:** Owner of the gym.
- **What it does:** Show `qrPayload` as a QR image and fetch a new one after `refreshAfterSeconds`. Works in read-only gyms, not in suspended ones.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-in-qr HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
  "token": "v1.29952977.p5wZAvf7L3992AWrG9hKQpMrpku1buIApSFu-d4Zpy4",
  "qrPayload": "calfit://check-in?gym=bcd183e5-f263-483d-ab3f-c2489a2b08d9&t=v1.29952977.p5wZAvf7L3992AWrG9hKQpMrpku1buIApSFu-d4Zpy4",
  "issuedAt": "2026-12-13T16:17:00.000Z",
  "expiresAt": "2026-12-13T16:18:00.000Z",
  "refreshAfterSeconds": 18
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `gymId` | string, UUID | Gym id |
| `token` | string: `v1.`, a window number, `.` and 43 characters | What the app sends to `POST /check-ins` |
| `qrPayload` | string, URI | `calfit://check-in?gym=` + gym id + `&t=` + token |
| `issuedAt` | string, ISO 8601 date-time in UTC | Start of the 60-second window |
| `expiresAt` | string, ISO 8601 date-time in UTC | When the next token takes over. This token still works for 60 seconds after that |
| `refreshAfterSeconds` | integer | 1 to 60: fetch again after this |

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
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-in-qr", "timestamp": "2026-12-13T16:17:36.007Z", "requestId": "6284106e-537b-486d-adcb-e63ecb156d2b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-in-qr", "timestamp": "2026-12-13T16:17:36.008Z", "requestId": "abdb1e10-682f-4e98-8d79-dcb89a62c188"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-in-qr", "timestamp": "2026-12-13T16:17:36.010Z", "requestId": "e4b5e716-3e7d-45fa-ae69-5be2dd4f437b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-in-qr", "timestamp": "2026-12-13T16:17:36.013Z", "requestId": "f1ffb028-9714-4ce2-87b4-8900ccd6624b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-in-qr", "timestamp": "2026-12-13T16:17:36.017Z", "requestId": "653f9508-31d1-4cee-9866-48e1122a12ea"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-in-qr", "timestamp": "2026-12-13T16:17:36.021Z", "requestId": "9c90528f-ad2f-4aee-acab-0cb4c0adb0ea"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-in-qr", "timestamp": "2026-12-13T16:17:36.024Z", "requestId": "57688b73-1598-4994-b335-000e6f390012"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/check-in-qr", "timestamp": "2026-12-13T16:17:47.644Z", "requestId": "67b1eaf9-ba56-4ba4-8fa7-7ed3e2f47307"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/check-in-qr", "timestamp": "2026-12-13T16:17:47.672Z", "requestId": "a87c8a3c-ad92-4a43-81d1-7b780b00b82b"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/check-in-qr", "timestamp": "2026-12-13T16:17:47.638Z", "requestId": "57463220-0aab-4c6c-b9e5-2da381b0a6af"}
```

## POST /gyms/{gymId}/check-ins: Check in with the gym QR

- **Method and path:** `POST /api/v1/gyms/{gymId}/check-ins`
- **Access:** Active member of the gym (the MEMBER role) with a completed profile. An owner must also join their own gym as a member.
- **What it does:** One valid check-in per person per IST day, across all gyms. The checks run in this order: membership, suspended gym, profile, QR token, GPS accuracy, distance, already checked in. Works in read-only gyms, not in suspended ones. See the check-in rulebook in [10-engine-specifications.md](10-engine-specifications.md).
- **Database:** Under a lock on the person's streak row: creates the check-in with the distance (never the coordinates), updates the streak, writes streak events and awards badges. No notification is sent for a badge.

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
| `token` | string | Yes | none | 1 to 100 characters: the `t` value of the QR code |
| `latitude` | number | Yes | none | -90 to 90 |
| `longitude` | number | Yes | none | -180 to 180 |
| `accuracyM` | number | Yes | none | More than 0, at most 1,000,000. Over 100 is refused by the accuracy check |

Unknown fields are ignored.

**Example request (Day 7: the 7-day badge is earned)**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "token": "v1.29952977.p5wZAvf7L3992AWrG9hKQpMrpku1buIApSFu-d4Zpy4",
  "latitude": 23.1673,
  "longitude": 79.9337,
  "accuracyM": 12.5
}
```

**Success response (Day 7: the 7-day badge is earned):** `201 Created`

```json
{
  "checkIn": {
    "checkInId": "2f692b49-be8d-42af-b16d-b8167561781c",
    "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
    "date": "2026-12-13",
    "checkedInAt": "2026-12-13T16:17:42.393Z",
    "source": "QR",
    "distanceM": 15,
    "voided": false
  },
  "streak": {
    "status": "CHECKED_IN_TODAY",
    "currentStreak": 7,
    "longestStreak": 7,
    "totalCheckIns": 7,
    "lastCheckInDate": "2026-12-13",
    "streakStartDate": "2026-12-07",
    "checkedInToday": true,
    "restDay": {
      "enabled": true,
      "pending": false,
      "availableFrom": null
    },
    "badges": [
      {
        "code": "STREAK_7",
        "name": "7 Day Streak",
        "description": "Checked in 7 days in a row",
        "threshold": 7,
        "awardedAt": "2026-12-13T16:17:42.410Z"
      }
    ],
    "nextBadge": {
      "code": "STREAK_14",
      "name": "14 Day Streak",
      "description": "Checked in 14 days in a row",
      "threshold": 14,
      "daysToGo": 7
    },
    "pause": null,
    "pauseDaysLeft": 7
  },
  "newBadges": [
    {
      "code": "STREAK_7",
      "name": "7 Day Streak",
      "description": "Checked in 7 days in a row",
      "threshold": 7
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `checkIn` | object | The check-in |
| `checkIn.checkInId` | string, UUID | Check-in id |
| `checkIn.gymId` | string, UUID | Gym id |
| `checkIn.date` | string, YYYY-MM-DD (IST calendar day) | The day it counts for |
| `checkIn.checkedInAt` | string, ISO 8601 date-time in UTC | Exact time |
| `checkIn.source` | string: QR or MANUAL | Scanned by the member, or marked by the owner |
| `checkIn.distanceM` | integer, or null | Metres from the gym; null for MANUAL. Coordinates are never stored |
| `checkIn.voided` | boolean | true after the owner voided it |
| `streak` | object | The streak after it |
| `streak.status` | string: NONE, ALIVE, CHECKED_IN_TODAY or BROKEN | NONE: never checked in. ALIVE: continues with a check-in today. BROKEN: the next check-in starts again at 1 |
| `streak.currentStreak` | integer | 0 when NONE or BROKEN |
| `streak.longestStreak` | integer | Best streak ever |
| `streak.totalCheckIns` | integer | Valid check-ins at all gyms |
| `streak.lastCheckInDate` | string, YYYY-MM-DD (IST calendar day), or null | Last valid check-in |
| `streak.streakStartDate` | string, YYYY-MM-DD (IST calendar day), or null | First day of this streak; null when not alive |
| `streak.checkedInToday` | boolean | true after a valid check-in today |
| `streak.restDay` | object | The forgiveness rule |
| `streak.restDay.enabled` | boolean | false when the rule is turned off in app_config |
| `streak.restDay.pending` | boolean | true when one missed day will be forgiven by the next check-in |
| `streak.restDay.availableFrom` | string, YYYY-MM-DD (IST calendar day), or null | When the next rest day can be used; null when one is free now |
| `streak.badges` | array of objects | Badges earned |
| `streak.badges[].code` | string, for example STREAK_7 | Badge code |
| `streak.badges[].name` | string | Name |
| `streak.badges[].description` | string, or null | Description |
| `streak.badges[].threshold` | integer | Streak length that earns it |
| `streak.badges[].awardedAt` | string, ISO 8601 date-time in UTC | When it was earned |
| `streak.nextBadge` | object, or null | The next badge to aim for; null when there is none |
| `streak.nextBadge.code` | string, for example STREAK_7 | Badge code |
| `streak.nextBadge.name` | string | Name |
| `streak.nextBadge.description` | string, or null | Description |
| `streak.nextBadge.threshold` | integer | Streak length that earns it |
| `streak.nextBadge.daysToGo` | integer | Check-in days still needed |
| `newBadges` | array of objects | Badges earned by this check-in |
| `newBadges[].code` | string, for example STREAK_7 | Badge code |
| `newBadges[].name` | string | Name |
| `newBadges[].description` | string, or null | Description |
| `newBadges[].threshold` | integer | Streak length that earns it |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A field is missing or breaks a rule |
| 400 Bad Request | `CHECKIN_TOKEN_INVALID` | Not a genuine token for this gym |
| 400 Bad Request | `CHECKIN_TOKEN_EXPIRED` | A genuine token that is older than the previous 60-second window |
| 400 Bad Request | `CHECKIN_LOCATION_INACCURATE` | accuracyM is over 100 |
| 400 Bad Request | `CHECKIN_TOO_FAR` | The distance is more than the gym's checkInRadiusM |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `MEMBERSHIP_NOT_FOUND` | Active in the gym, but only as owner or trainer |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `ALREADY_CHECKED_IN_TODAY` | A valid check-in exists today, at any gym |
| 409 Conflict | `PROFILE_NOT_COMPLETED` | The profile is not complete |
| 409 Conflict | `CHECKIN_RETRY` | 3 attempts to lock this person's streak lost a race † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "longitude", "message": "Invalid input: expected number, received undefined"}, {"field": "accuracyM", "message": "Invalid input: expected number, received undefined"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.260Z", "requestId": "f66f0199-46fc-41ab-b3c0-d667c07d8406"}
{"statusCode": 400, "error": "Bad Request", "code": "CHECKIN_TOKEN_INVALID", "message": "This QR code is not valid for this gym. Scan the code on the gym screen.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.276Z", "requestId": "5142bd77-ce8d-4246-a3e0-f709a77cd61c"}
{"statusCode": 400, "error": "Bad Request", "code": "CHECKIN_TOKEN_EXPIRED", "message": "This QR code has expired. Scan the current code on the gym screen.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.359Z", "requestId": "a40305a6-dd8d-4b43-ad04-e006b9fbdc07"}
{"statusCode": 400, "error": "Bad Request", "code": "CHECKIN_LOCATION_INACCURATE", "message": "Your location is not accurate enough (it must be within 100 m). Turn on precise location and try again, or ask the owner to mark you present.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.370Z", "requestId": "98ea9264-4984-4352-8bfc-684d3e161a20"}
{"statusCode": 400, "error": "Bad Request", "code": "CHECKIN_TOO_FAR", "message": "You are about 1112 m from the gym. Check in within 200 m of it.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.380Z", "requestId": "99c8a95e-f970-45b7-9cbc-8b615830808f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.027Z", "requestId": "f1084f1a-0ade-4bc1-a5da-fb26fe7e23a2"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.029Z", "requestId": "506d73e5-c05e-42b7-8bed-bec143e5ed1f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.032Z", "requestId": "7bf578cc-37b7-4fc8-85d0-67f8193238d5"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.036Z", "requestId": "f07c5531-2627-4eaa-bddf-1829a8e1c5c7"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.039Z", "requestId": "af8d7fa5-98c0-4545-b154-d50adad01aef"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.043Z", "requestId": "52dbe606-4eac-4793-8a83-86aafffa3290"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/check-ins", "timestamp": "2026-12-13T16:17:47.735Z", "requestId": "ae973456-011a-4638-91a5-85178abd77fb"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBERSHIP_NOT_FOUND", "message": "You are not a member of this gym.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.267Z", "requestId": "95a9c4e4-0e0a-47fe-851a-f8e884ea1e32"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/check-ins", "timestamp": "2026-12-13T16:17:47.678Z", "requestId": "3484b6ad-8094-44f8-88c0-6949b34fad80"}
{"statusCode": 409, "error": "Conflict", "code": "ALREADY_CHECKED_IN_TODAY", "message": "You have already checked in today.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.435Z", "requestId": "e6054c06-a384-479b-a007-3785db387af6"}
{"statusCode": 409, "error": "Conflict", "code": "PROFILE_NOT_COMPLETED", "message": "Finish setting up your profile first.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.548Z", "requestId": "5c728f81-9501-44be-a5e3-f17cb4f1b049"}
{"statusCode": 409, "error": "Conflict", "code": "CHECKIN_RETRY", "message": "Another change to this streak is in progress. Please try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## POST /gyms/{gymId}/members/{memberId}/check-ins: Mark a member present

- **Method and path:** `POST /api/v1/gyms/{gymId}/members/{memberId}/check-ins`
- **Access:** Owner of the gym.
- **What it does:** For today (IST) and ACTIVE members only. No location check and no request body. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** The same as a QR check-in, with source MANUAL and the owner recorded. Writes `check_in.manual`.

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
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/01a16c1c-841b-412a-a020-8e06577857fb/check-ins HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `201 Created`

```json
{
  "checkIn": {
    "checkInId": "c7c098c6-f5b4-4f9c-a8f3-197658ab2584",
    "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
    "date": "2026-12-13",
    "checkedInAt": "2026-12-13T16:17:42.631Z",
    "source": "MANUAL",
    "distanceM": null,
    "voided": false
  },
  "streak": {
    "status": "CHECKED_IN_TODAY",
    "currentStreak": 1,
    "longestStreak": 1,
    "totalCheckIns": 1,
    "lastCheckInDate": "2026-12-13",
    "streakStartDate": "2026-12-13",
    "checkedInToday": true,
    "restDay": {
      "enabled": true,
      "pending": false,
      "availableFrom": null
    },
    "badges": [],
    "nextBadge": {
      "code": "STREAK_7",
      "name": "7 Day Streak",
      "description": "Checked in 7 days in a row",
      "threshold": 7,
      "daysToGo": 6
    },
    "pause": null,
    "pauseDaysLeft": 7
  },
  "newBadges": []
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `checkIn` | object | The check-in |
| `checkIn.checkInId` | string, UUID | Check-in id |
| `checkIn.gymId` | string, UUID | Gym id |
| `checkIn.date` | string, YYYY-MM-DD (IST calendar day) | The day it counts for |
| `checkIn.checkedInAt` | string, ISO 8601 date-time in UTC | Exact time |
| `checkIn.source` | string: QR or MANUAL | Scanned by the member, or marked by the owner |
| `checkIn.distanceM` | integer, or null | Metres from the gym; null for MANUAL. Coordinates are never stored |
| `checkIn.voided` | boolean | true after the owner voided it |
| `streak` | object | The member's streak after it |
| `streak.status` | string: NONE, ALIVE, CHECKED_IN_TODAY or BROKEN | NONE: never checked in. ALIVE: continues with a check-in today. BROKEN: the next check-in starts again at 1 |
| `streak.currentStreak` | integer | 0 when NONE or BROKEN |
| `streak.longestStreak` | integer | Best streak ever |
| `streak.totalCheckIns` | integer | Valid check-ins at all gyms |
| `streak.lastCheckInDate` | string, YYYY-MM-DD (IST calendar day), or null | Last valid check-in |
| `streak.streakStartDate` | string, YYYY-MM-DD (IST calendar day), or null | First day of this streak; null when not alive |
| `streak.checkedInToday` | boolean | true after a valid check-in today |
| `streak.restDay` | object | The forgiveness rule |
| `streak.restDay.enabled` | boolean | false when the rule is turned off in app_config |
| `streak.restDay.pending` | boolean | true when one missed day will be forgiven by the next check-in |
| `streak.restDay.availableFrom` | string, YYYY-MM-DD (IST calendar day), or null | When the next rest day can be used; null when one is free now |
| `streak.badges` | array of objects | Badges earned |
| `streak.badges[].code` | string, for example STREAK_7 | Badge code |
| `streak.badges[].name` | string | Name |
| `streak.badges[].description` | string, or null | Description |
| `streak.badges[].threshold` | integer | Streak length that earns it |
| `streak.badges[].awardedAt` | string, ISO 8601 date-time in UTC | When it was earned |
| `streak.nextBadge` | object, or null | The next badge to aim for; null when there is none |
| `streak.nextBadge.code` | string, for example STREAK_7 | Badge code |
| `streak.nextBadge.name` | string | Name |
| `streak.nextBadge.description` | string, or null | Description |
| `streak.nextBadge.threshold` | integer | Streak length that earns it |
| `streak.nextBadge.daysToGo` | integer | Check-in days still needed |
| `newBadges` | array of objects | Badges earned by this check-in |
| `newBadges[].code` | string, for example STREAK_7 | Badge code |
| `newBadges[].name` | string | Name |
| `newBadges[].description` | string, or null | Description |
| `newBadges[].threshold` | integer | Streak length that earns it |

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
| 409 Conflict | `ALREADY_CHECKED_IN_TODAY` | A valid check-in exists today, at any gym |
| 409 Conflict | `MEMBER_NOT_ACTIVE` | The member is invited, pending or removed |
| 409 Conflict | `CHECKIN_RETRY` | 3 attempts to lock this person's streak lost a race † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/check-ins", "timestamp": "2026-12-13T16:17:36.064Z", "requestId": "14a92235-eaef-48bf-b3b9-f4324bcb901f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/check-ins", "timestamp": "2026-12-13T16:17:36.065Z", "requestId": "ad3d1f26-7f19-4a6c-aadc-0a09e5952421"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/check-ins", "timestamp": "2026-12-13T16:17:36.067Z", "requestId": "47c7be9a-0df4-4d2a-bc52-f03660681c6c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/check-ins", "timestamp": "2026-12-13T16:17:36.070Z", "requestId": "0bcbb0b4-a096-4fc4-96fd-b6003a02d8fc"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/check-ins", "timestamp": "2026-12-13T16:17:36.075Z", "requestId": "bc06c90b-511c-4ecd-ba4c-78b5c9ffcd36"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/check-ins", "timestamp": "2026-12-13T16:17:36.079Z", "requestId": "f4c16b9a-05fd-4e80-a6f8-0b5ee670bea7"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/check-ins", "timestamp": "2026-12-13T16:17:36.083Z", "requestId": "ea2c8aa3-0e7e-47a7-b942-21f646ea698d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000/check-ins", "timestamp": "2026-12-13T16:17:47.793Z", "requestId": "47aef115-a322-4a59-afb6-6426313422a7"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/members/00000000-0000-4000-8000-000000000000/check-ins", "timestamp": "2026-12-13T16:17:47.812Z", "requestId": "8eb368e1-0cdb-43a9-8a04-51ab4632e4d9"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/members/00000000-0000-4000-8000-000000000000/check-ins", "timestamp": "2026-12-13T16:17:47.822Z", "requestId": "e9a9384b-2304-486e-a5dc-814e8d11f352"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBER_NOT_FOUND", "message": "Member not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/00000000-0000-4000-8000-000000000000/check-ins", "timestamp": "2026-12-13T16:17:42.663Z", "requestId": "4b7ba432-3009-4947-88c0-6a4c15972183"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/00000000-0000-4000-8000-000000000000/check-ins", "timestamp": "2026-12-13T16:17:47.787Z", "requestId": "d1c04721-99bc-4b1f-9310-19af8f905ead"}
{"statusCode": 409, "error": "Conflict", "code": "ALREADY_CHECKED_IN_TODAY", "message": "You have already checked in today.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/01a16c1c-841b-412a-a020-8e06577857fb/check-ins", "timestamp": "2026-12-13T16:17:42.657Z", "requestId": "197e07e4-61e6-4975-a7a1-ea6a2febf753"}
{"statusCode": 409, "error": "Conflict", "code": "MEMBER_NOT_ACTIVE", "message": "Only active members can be marked present.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/b22f7085-7563-4a60-84ef-70edcfb12194/check-ins", "timestamp": "2026-12-13T16:17:42.669Z", "requestId": "3d53f5c3-f1b6-4fc9-a8cc-383e79184f95"}
{"statusCode": 409, "error": "Conflict", "code": "CHECKIN_RETRY", "message": "Another change to this streak is in progress. Please try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## POST /gyms/{gymId}/check-ins/{checkInId}/void: Void a check-in

- **Method and path:** `POST /api/v1/gyms/{gymId}/check-ins/{checkInId}/void`
- **Access:** Owner of the gym.
- **What it does:** For check-ins of today and the 7 days before. The row is kept and marked as voided. The streak is recalculated, and badges above the new longest streak are removed. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Marks the check-in voided with the reason and the owner, rebuilds the streak and its events from that day on, removes badges, and writes `check_in.voided`.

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
| `checkInId` | string, UUID | Yes | Check-in id |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `reason` | string | Yes | none | 3 to 200 characters after trimming; one line |

Unknown fields are ignored.

**Example request (Voiding a day in the middle: the gap is covered by the rest day, the streak drops to 6 and the 7-day badge is removed)**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins/a85e32ec-9698-453b-898b-14fd4c5700bd/void HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "reason": "Scanned by a friend"
}
```

**Success response (Voiding a day in the middle: the gap is covered by the rest day, the streak drops to 6 and the 7-day badge is removed):** `200 OK`

```json
{
  "checkIn": {
    "checkInId": "a85e32ec-9698-453b-898b-14fd4c5700bd",
    "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
    "date": "2026-12-10",
    "checkedInAt": "2026-12-10T01:30:00.000Z",
    "source": "QR",
    "distanceM": 18,
    "voided": true
  },
  "streak": {
    "status": "CHECKED_IN_TODAY",
    "currentStreak": 6,
    "longestStreak": 6,
    "totalCheckIns": 6,
    "lastCheckInDate": "2026-12-13",
    "streakStartDate": "2026-12-07",
    "checkedInToday": true,
    "restDay": {
      "enabled": true,
      "pending": false,
      "availableFrom": "2026-12-17"
    },
    "badges": [],
    "nextBadge": {
      "code": "STREAK_7",
      "name": "7 Day Streak",
      "description": "Checked in 7 days in a row",
      "threshold": 7,
      "daysToGo": 1
    },
    "pause": null,
    "pauseDaysLeft": 7
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `checkIn` | object | The voided check-in |
| `checkIn.checkInId` | string, UUID | Check-in id |
| `checkIn.gymId` | string, UUID | Gym id |
| `checkIn.date` | string, YYYY-MM-DD (IST calendar day) | The day it counts for |
| `checkIn.checkedInAt` | string, ISO 8601 date-time in UTC | Exact time |
| `checkIn.source` | string: QR or MANUAL | Scanned by the member, or marked by the owner |
| `checkIn.distanceM` | integer, or null | Metres from the gym; null for MANUAL. Coordinates are never stored |
| `checkIn.voided` | boolean | true after the owner voided it |
| `streak` | object | The member's streak after it |
| `streak.status` | string: NONE, ALIVE, CHECKED_IN_TODAY or BROKEN | NONE: never checked in. ALIVE: continues with a check-in today. BROKEN: the next check-in starts again at 1 |
| `streak.currentStreak` | integer | 0 when NONE or BROKEN |
| `streak.longestStreak` | integer | Best streak ever |
| `streak.totalCheckIns` | integer | Valid check-ins at all gyms |
| `streak.lastCheckInDate` | string, YYYY-MM-DD (IST calendar day), or null | Last valid check-in |
| `streak.streakStartDate` | string, YYYY-MM-DD (IST calendar day), or null | First day of this streak; null when not alive |
| `streak.checkedInToday` | boolean | true after a valid check-in today |
| `streak.restDay` | object | The forgiveness rule |
| `streak.restDay.enabled` | boolean | false when the rule is turned off in app_config |
| `streak.restDay.pending` | boolean | true when one missed day will be forgiven by the next check-in |
| `streak.restDay.availableFrom` | string, YYYY-MM-DD (IST calendar day), or null | When the next rest day can be used; null when one is free now |
| `streak.badges` | array of objects | Badges earned |
| `streak.badges[].code` | string, for example STREAK_7 | Badge code |
| `streak.badges[].name` | string | Name |
| `streak.badges[].description` | string, or null | Description |
| `streak.badges[].threshold` | integer | Streak length that earns it |
| `streak.badges[].awardedAt` | string, ISO 8601 date-time in UTC | When it was earned |
| `streak.nextBadge` | object, or null | The next badge to aim for; null when there is none |
| `streak.nextBadge.code` | string, for example STREAK_7 | Badge code |
| `streak.nextBadge.name` | string | Name |
| `streak.nextBadge.description` | string, or null | Description |
| `streak.nextBadge.threshold` | integer | Streak length that earns it |
| `streak.nextBadge.daysToGo` | integer | Check-in days still needed |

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
| 404 Not Found | `CHECKIN_NOT_FOUND` | No check-in with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `CHECKIN_ALREADY_VOIDED` | The check-in was voided before |
| 409 Conflict | `CHECKIN_VOID_WINDOW_PASSED` | The check-in is more than 7 days old |
| 409 Conflict | `CHECKIN_RETRY` | 3 attempts to lock this person's streak lost a race † |

† Written from the source code. This error was not reproduced on the capture server.

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "reason", "message": "Give a short reason (at least 3 characters)"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins/c7c098c6-f5b4-4f9c-a8f3-197658ab2584/void", "timestamp": "2026-12-13T16:17:42.700Z", "requestId": "a1fdfc89-2eb0-42cf-83da-0a64e78edbcd"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/c56a4180-65aa-42ec-a945-5fd21dec0538/void", "timestamp": "2026-12-13T16:17:36.084Z", "requestId": "5ea443d9-cd45-4283-964c-5bb71dd5d72e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/c56a4180-65aa-42ec-a945-5fd21dec0538/void", "timestamp": "2026-12-13T16:17:36.085Z", "requestId": "6dc0d3df-bc60-4be4-9f73-ef7434e90a6a"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/c56a4180-65aa-42ec-a945-5fd21dec0538/void", "timestamp": "2026-12-13T16:17:36.087Z", "requestId": "6e6e6449-0115-43b2-bd22-e50888e48aa5"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/c56a4180-65aa-42ec-a945-5fd21dec0538/void", "timestamp": "2026-12-13T16:17:36.090Z", "requestId": "9f825fb9-5ca9-458b-b47a-f305688ac788"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/c56a4180-65aa-42ec-a945-5fd21dec0538/void", "timestamp": "2026-12-13T16:17:36.093Z", "requestId": "dae2b9d2-605f-4d7d-b54e-045f00acbcdf"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/c56a4180-65aa-42ec-a945-5fd21dec0538/void", "timestamp": "2026-12-13T16:17:36.097Z", "requestId": "b23fb5cc-e5e0-457b-868e-fc8259957ecf"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/c56a4180-65aa-42ec-a945-5fd21dec0538/void", "timestamp": "2026-12-13T16:17:36.100Z", "requestId": "d76f3c9f-b499-4b84-8fce-f00c951a4180"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/check-ins/00000000-0000-4000-8000-000000000000/void", "timestamp": "2026-12-13T16:17:47.838Z", "requestId": "1781825c-0714-41f1-b871-558ceac016f4"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/check-ins/00000000-0000-4000-8000-000000000000/void", "timestamp": "2026-12-13T16:17:47.864Z", "requestId": "932bb05f-5812-4c6e-a4f2-69820b1488cf"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/check-ins/00000000-0000-4000-8000-000000000000/void", "timestamp": "2026-12-13T16:17:47.871Z", "requestId": "a869f73e-57f4-4c85-81f2-145becba2163"}
{"statusCode": 404, "error": "Not Found", "code": "CHECKIN_NOT_FOUND", "message": "Check-in not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins/00000000-0000-4000-8000-000000000000/void", "timestamp": "2026-12-13T16:17:42.707Z", "requestId": "6105ab86-dd75-4317-b69a-691ea407e3e3"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/check-ins/00000000-0000-4000-8000-000000000000/void", "timestamp": "2026-12-13T16:17:47.832Z", "requestId": "742e0b46-6516-4cd0-95c0-405bb8a2b3d5"}
{"statusCode": 409, "error": "Conflict", "code": "CHECKIN_ALREADY_VOIDED", "message": "This check-in has already been voided.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins/a85e32ec-9698-453b-898b-14fd4c5700bd/void", "timestamp": "2026-12-13T16:17:42.819Z", "requestId": "c1ba1b6b-e91d-4666-9cd2-782455e8d26a"}
{"statusCode": 409, "error": "Conflict", "code": "CHECKIN_VOID_WINDOW_PASSED", "message": "Check-ins can only be voided for today and the previous 7 days.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins/78879847-3364-4556-b70f-e2f0b6cbd922/void", "timestamp": "2026-12-13T16:17:42.917Z", "requestId": "a50cb12c-f46c-4315-be37-68d73705bcf1"}
{"statusCode": 409, "error": "Conflict", "code": "CHECKIN_RETRY", "message": "Another change to this streak is in progress. Please try again.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/void", "timestamp": "2026-12-13T16:17:36.026Z", "requestId": "da8e7054-bc7d-4675-bbd1-7fc17768a243"}
```

## GET /gyms/{gymId}/check-ins: Attendance for one day

- **Method and path:** `GET /api/v1/gyms/{gymId}/check-ins`
- **Access:** Owner of the gym.
- **What it does:** Earliest check-in first, voided ones included. Names only: no phone numbers or locations. Works in read-only and suspended gyms.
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
| `date` | string, YYYY-MM-DD | No | today in IST | Today or up to 90 days back |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins?date=2026-12-13&limit=50 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "date": "2026-12-13",
  "items": [
    {
      "checkInId": "2f692b49-be8d-42af-b16d-b8167561781c",
      "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
      "userId": "3f6433e4-16fa-474b-827c-880bfb4d102b",
      "name": "Rohan Verma",
      "username": "rohan.verma",
      "avatarUrl": null,
      "checkedInAt": "2026-12-13T16:17:42.393Z",
      "source": "QR",
      "distanceM": 15,
      "voided": false,
      "voidedAt": null,
      "voidReason": null
    },
    {
      "checkInId": "c7c098c6-f5b4-4f9c-a8f3-197658ab2584",
      "memberId": "01a16c1c-841b-412a-a020-8e06577857fb",
      "userId": "b91e4775-bd4b-4675-b9d7-ba4b945dc266",
      "name": null,
      "username": null,
      "avatarUrl": null,
      "checkedInAt": "2026-12-13T16:17:42.631Z",
      "source": "MANUAL",
      "distanceM": null,
      "voided": false,
      "voidedAt": null,
      "voidReason": null
    }
  ],
  "nextCursor": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `date` | string, YYYY-MM-DD (IST calendar day) | The day shown |
| `items` | array of objects | The page |
| `items[].checkInId` | string, UUID | Check-in id |
| `items[].memberId` | string, UUID, or null | Membership id |
| `items[].userId` | string, UUID | User id |
| `items[].name` | string, or null | Name |
| `items[].username` | string, or null | Username |
| `items[].avatarUrl` | string, or null | Avatar URL |
| `items[].checkedInAt` | string, ISO 8601 date-time in UTC | Time |
| `items[].source` | string: QR or MANUAL | How |
| `items[].distanceM` | integer, or null | Metres from the gym; null for MANUAL |
| `items[].voided` | boolean | Voided |
| `items[].voidedAt` | string, ISO 8601 date-time in UTC, or null | When voided |
| `items[].voidReason` | string, or null | Why |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | The date is malformed, in the future or over 90 days ago, or limit or cursor breaks a rule |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "date", "message": "Attendance is available for the last 90 days"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/check-ins", "timestamp": "2026-12-13T16:17:42.687Z", "requestId": "61e0e98a-3ae8-4c99-b403-d7ddd7161aec"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.044Z", "requestId": "4b942ed3-936d-460a-b017-53c0e73ebc2b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.045Z", "requestId": "35ac2c53-5ccb-4c9f-937c-9ec7cddb279a"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.047Z", "requestId": "e416fb86-4767-49c1-a714-ba3511425976"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.051Z", "requestId": "ed10a92b-c23c-45ef-8284-48da773de8e6"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.055Z", "requestId": "74571348-7d74-418b-84d2-553379dae829"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.058Z", "requestId": "f7769ca8-4bfb-40a7-8eb5-f4821ed4e50b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/check-ins", "timestamp": "2026-12-13T16:17:36.062Z", "requestId": "ab9e9dda-1333-4e17-bba7-f9f64c8d6366"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/check-ins", "timestamp": "2026-12-13T16:17:47.747Z", "requestId": "258b3b5e-4904-4692-8860-20831916da1f"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/check-ins", "timestamp": "2026-12-13T16:17:47.740Z", "requestId": "b8c2c93c-4d71-4109-989b-4b9081aac7bd"}
```

## GET /users/me/streak: My streak and badges

- **Method and path:** `GET /api/v1/users/me/streak`
- **Access:** Any signed-in user.
- **What it does:** One streak per person across all gyms. Worked out when read, so a broken streak shows as BROKEN without waiting for a job.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**: none

**Query parameters**: none

**Request body**: none

**Example request (Streak alive, not checked in yet today)**

```http
GET /api/v1/users/me/streak HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Streak alive, not checked in yet today):** `200 OK`

```json
{
  "status": "ALIVE",
  "currentStreak": 6,
  "longestStreak": 6,
  "totalCheckIns": 6,
  "lastCheckInDate": "2026-12-12",
  "streakStartDate": "2026-12-07",
  "checkedInToday": false,
  "restDay": {
    "enabled": true,
    "pending": false,
    "availableFrom": null
  },
  "badges": [],
  "nextBadge": {
    "code": "STREAK_7",
    "name": "7 Day Streak",
    "description": "Checked in 7 days in a row",
    "threshold": 7,
    "daysToGo": 1
  },
  "pause": null,
  "pauseDaysLeft": 7
}
```

**Example request (After today's check-in)**

```http
GET /api/v1/users/me/streak HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (After today's check-in):** `200 OK`

```json
{
  "status": "CHECKED_IN_TODAY",
  "currentStreak": 7,
  "longestStreak": 7,
  "totalCheckIns": 7,
  "lastCheckInDate": "2026-12-13",
  "streakStartDate": "2026-12-07",
  "checkedInToday": true,
  "restDay": {
    "enabled": true,
    "pending": false,
    "availableFrom": null
  },
  "badges": [
    {
      "code": "STREAK_7",
      "name": "7 Day Streak",
      "description": "Checked in 7 days in a row",
      "threshold": 7,
      "awardedAt": "2026-12-13T16:17:42.410Z"
    }
  ],
  "nextBadge": {
    "code": "STREAK_14",
    "name": "14 Day Streak",
    "description": "Checked in 14 days in a row",
    "threshold": 14,
    "daysToGo": 7
  },
  "pause": null,
  "pauseDaysLeft": 7
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `status` | string: NONE, ALIVE, CHECKED_IN_TODAY or BROKEN | NONE: never checked in. ALIVE: continues with a check-in today. BROKEN: the next check-in starts again at 1 |
| `currentStreak` | integer | 0 when NONE or BROKEN |
| `longestStreak` | integer | Best streak ever |
| `totalCheckIns` | integer | Valid check-ins at all gyms |
| `lastCheckInDate` | string, YYYY-MM-DD (IST calendar day), or null | Last valid check-in |
| `streakStartDate` | string, YYYY-MM-DD (IST calendar day), or null | First day of this streak; null when not alive |
| `checkedInToday` | boolean | true after a valid check-in today |
| `restDay` | object | The forgiveness rule |
| `restDay.enabled` | boolean | false when the rule is turned off in app_config |
| `restDay.pending` | boolean | true when one missed day will be forgiven by the next check-in |
| `restDay.availableFrom` | string, YYYY-MM-DD (IST calendar day), or null | When the next rest day can be used; null when one is free now |
| `badges` | array of objects | Badges earned |
| `badges[].code` | string, for example STREAK_7 | Badge code |
| `badges[].name` | string | Name |
| `badges[].description` | string, or null | Description |
| `badges[].threshold` | integer | Streak length that earns it |
| `badges[].awardedAt` | string, ISO 8601 date-time in UTC | When it was earned |
| `nextBadge` | object, or null | The next badge to aim for; null when there is none |
| `nextBadge.code` | string, for example STREAK_7 | Badge code |
| `nextBadge.name` | string | Name |
| `nextBadge.description` | string, or null | Description |
| `nextBadge.threshold` | integer | Streak length that earns it |
| `nextBadge.daysToGo` | integer | Check-in days still needed |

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
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/streak", "timestamp": "2026-12-13T16:17:36.102Z", "requestId": "ecf91dec-93f6-40a2-9e05-1469f43e63e6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/streak", "timestamp": "2026-12-13T16:17:36.103Z", "requestId": "9132b11b-c859-419c-83b9-ecf0513ca1a0"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/streak", "timestamp": "2026-12-13T16:17:36.105Z", "requestId": "dd2e7a42-a2e5-4379-815b-9489f7b33984"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/streak", "timestamp": "2026-12-13T16:17:36.108Z", "requestId": "7c2e49d5-a3a3-4ac9-ada7-a6558df4a13d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/streak", "timestamp": "2026-12-13T16:17:36.111Z", "requestId": "963d4c4d-a1c8-4550-b6d8-7de66871123e"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/streak", "timestamp": "2026-12-13T16:17:36.115Z", "requestId": "93538535-f3f2-4edf-b2bf-63da87048f3a"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/streak", "timestamp": "2026-12-13T16:17:36.118Z", "requestId": "0edae2f9-6112-4b13-8cc7-fade8f9d8657"}
```

## GET /users/me/check-ins: My check-ins

- **Method and path:** `GET /api/v1/users/me/check-ins`
- **Access:** Any signed-in user.
- **What it does:** At every gym, newest first, voided ones included.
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
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/users/me/check-ins?limit=2 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "checkInId": "2f692b49-be8d-42af-b16d-b8167561781c",
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "gymName": "Iron Temple Gym",
      "date": "2026-12-13",
      "checkedInAt": "2026-12-13T16:17:42.393Z",
      "source": "QR",
      "voided": false
    },
    {
      "checkInId": "26854240-b580-4410-bd8e-cfd7202207b7",
      "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
      "gymName": "Iron Temple Gym",
      "date": "2026-12-12",
      "checkedInAt": "2026-12-12T01:30:00.000Z",
      "source": "QR",
      "voided": false
    }
  ],
  "nextCursor": "26854240-b580-4410-bd8e-cfd7202207b7"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].checkInId` | string, UUID | Check-in id |
| `items[].gymId` | string, UUID | Gym id |
| `items[].gymName` | string | Gym name |
| `items[].date` | string, YYYY-MM-DD (IST calendar day) | Day |
| `items[].checkedInAt` | string, ISO 8601 date-time in UTC | Time |
| `items[].source` | string: QR or MANUAL | How |
| `items[].voided` | boolean | Voided |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "cursor", "message": "Invalid cursor"}], "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:42.696Z", "requestId": "e38b6343-8fb0-4302-8538-55807b4e50f3"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:36.119Z", "requestId": "80a82fa2-a2a1-4ab2-b0d9-8ff7e085f847"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:36.121Z", "requestId": "ef9d7947-cc69-48ce-b6ea-5ce84baa1aee"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:36.122Z", "requestId": "67f47bcc-30f1-45a4-99af-749e4102ca51"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:36.125Z", "requestId": "0f283a58-c797-471a-b576-1f127ed91e54"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:36.128Z", "requestId": "da4f56f4-8e74-4699-b2e2-bd5b1e4f5474"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:36.132Z", "requestId": "19a1ac6a-7047-435a-8c13-812111a55dc7"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/check-ins", "timestamp": "2026-12-13T16:17:36.135Z", "requestId": "5fa93de0-805b-4c9f-846f-1a40cc5831df"}
```
