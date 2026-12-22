# Streaks together, challenges and streak pauses

Two friends keep a streak together by checking in on the same day (one missed day in a row is forgiven). They pair with a 6-digit code, its QR code (`calfit://buddies?code=123456`), or an invite from a friend's profile. An invite sends an in-app notification, a phone notification and an email. A challenge is one person against another for 3, 7 or 14 days: most check-in days, or the best set of one exercise. Both need friends: people who follow each other.

Notification types: `BUDDY_INVITE`, `BUDDY_UPDATE` (joined, accepted, "your turn", grew), `BUDDY_REMINDER` (at 19:00 IST when a streak together ends tonight; email from 7 days), `CHALLENGE_INVITE`, `CHALLENGE_UPDATE` (accepted, declined, result). Their `data` holds `buddyId`, `inviteId` or `challengeId`, and `userId`.

## GET /users/me/buddies: My streaks together and invites

- **Method and path:** `GET /api/v1/users/me/buddies`
- **Access:** Any signed-in user.
- **What it does:** Active streaks together (most days first), invites to me, invites I sent, and my open code.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: none

**Example request (Two streaks)**

```http
GET /api/v1/users/me/buddies HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Two streaks):** `200 OK`

```json
{
  "items": [
    {
      "buddyId": "9b5ff788-ce07-4c11-991b-26a5b51fc1a6",
      "partner": {
        "userId": "483a05fa-a4f4-43ab-85b6-c89fc008bea1",
        "name": "Ravi Kumar",
        "username": "ravi.kumar",
        "avatarUrl": null
      },
      "status": "NONE",
      "current": 0,
      "longest": 0,
      "endsToday": false,
      "meToday": false,
      "partnerToday": false,
      "since": "2026-12-21T23:39:04.477Z"
    }
  ],
  "incoming": [],
  "outgoing": [
    {
      "inviteId": "fe79c7ff-b5bc-496a-9466-4c5254c27957",
      "person": {
        "userId": "92a82ed8-d902-404c-8eae-a393ee458033",
        "name": "Meera Iyer",
        "username": "meera.iyer",
        "avatarUrl": null
      },
      "expiresAt": "2026-12-28T23:39:04.509Z"
    }
  ],
  "code": null
}
```

**Example request (An invite came in)**

```http
GET /api/v1/users/me/buddies HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (An invite came in):** `200 OK`

```json
{
  "items": [],
  "incoming": [
    {
      "inviteId": "fe79c7ff-b5bc-496a-9466-4c5254c27957",
      "person": {
        "userId": "ebbf56a3-b848-41ee-bfb1-8fa67285fee1",
        "name": "Asha Rao",
        "username": "asha.rao",
        "avatarUrl": null
      },
      "expiresAt": "2026-12-28T23:39:04.509Z"
    }
  ],
  "outgoing": [],
  "code": null
}
```

**Example request (Nothing yet)**

```http
GET /api/v1/users/me/buddies HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Nothing yet):** `200 OK`

```json
{
  "items": [],
  "incoming": [],
  "outgoing": [],
  "code": null
}
```

## POST /users/me/buddies/code: Make a new 6-digit code

- **Method and path:** `POST /api/v1/users/me/buddies/code`
- **Access:** Any signed-in user.
- **What it does:** A code a friend enters or scans to start a streak together. Works once, for 24 hours. An earlier open code stops working.
- **Database:** Cancels my earlier code and writes a new invite.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: none

**Example request (New code)**

```http
POST /api/v1/users/me/buddies/code HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (New code):** `201 Created`

```json
{
  "code": "832899",
  "expiresAt": "2026-12-22T23:39:04.456Z"
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 403 | `SOCIAL_ADULTS_ONLY` | Under 18 |

## POST /users/me/buddies/join: Join with a code

- **Method and path:** `POST /api/v1/users/me/buddies/join`
- **Access:** Any signed-in user.
- **What it does:** Starts a streak together with the person whose code it is, and tells them.
- **Database:** Marks the invite accepted and writes the pair.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: `{ "code": "6 digits" }`

**Example request (Code works)**

```http
POST /api/v1/users/me/buddies/join HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "code": "248961"
}
```

**Success response (Code works):** `200 OK`

```json
{
  "buddyId": "9b5ff788-ce07-4c11-991b-26a5b51fc1a6",
  "partner": {
    "userId": "ebbf56a3-b848-41ee-bfb1-8fa67285fee1",
    "name": "Asha Rao",
    "username": "asha.rao",
    "avatarUrl": null
  },
  "status": "NONE",
  "current": 0,
  "longest": 0,
  "endsToday": false,
  "meToday": false,
  "partnerToday": false,
  "since": "2026-12-21T23:39:04.477Z"
}
```

**Example request (Wrong or old code)**

```http
POST /api/v1/users/me/buddies/join HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "code": "000000"
}
```

**Error response (Wrong or old code):** `404 Not Found`

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "code": "INVITE_NOT_FOUND",
  "message": "This invite or code does not work any more. Codes last 24 hours.",
  "path": "/api/v1/users/me/buddies/join",
  "timestamp": "2026-12-21T23:39:04.494Z",
  "requestId": "5f9b21bc-f986-4f0d-86c7-b2806a9545c8"
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | `INVITE_NOT_FOUND` | The code is wrong, used or older than 24 hours |
| 409 | `OWN_CODE` | My own code |
| 409 | `ALREADY_TOGETHER` | We already have a streak together |
| 429 | `TOO_MANY_BUDDIES` | One of us has 10 already |

## POST /users/me/buddies/invites: Invite a friend

- **Method and path:** `POST /api/v1/users/me/buddies/invites`
- **Access:** Any signed-in user.
- **What it does:** Invites a friend (people who follow each other). They get an in-app notification, a phone notification and an email. If they already invited me, this accepts that invite instead.
- **Database:** Writes an invite (7 days), or a pair.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: `{ "userId": "uuid" }`

**Example request (Invite sent)**

```http
POST /api/v1/users/me/buddies/invites HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "userId": "<userId>"
}
```

**Success response (Invite sent):** `201 Created`

```json
{
  "status": "PENDING",
  "inviteId": "fe79c7ff-b5bc-496a-9466-4c5254c27957",
  "buddy": null
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 403 | `FRIENDS_ONLY` | We do not follow each other |
| 409 | `ALREADY_TOGETHER` | We already have a streak together |
| 429 | `TOO_MANY_INVITES` | 20 a day |

## POST /users/me/buddies/invites/{inviteId}: Answer an invite

- **Method and path:** `POST /api/v1/users/me/buddies/invites/{inviteId}`
- **Access:** Any signed-in user.
- **What it does:** Accept or decline an invite sent to me. The sender is told when I accept.
- **Database:** Updates the invite; writes the pair on accept.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: `{ "accept": true }`

**Example request (Accepted)**

```http
POST /api/v1/users/me/buddies/invites/{inviteId} HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "accept": true
}
```

**Success response (Accepted):** `200 OK`

```json
{
  "status": "ACCEPTED",
  "inviteId": "fe79c7ff-b5bc-496a-9466-4c5254c27957",
  "buddy": {
    "buddyId": "227f349f-4c32-4dcd-8426-1638bcee1d99",
    "partner": {
      "userId": "ebbf56a3-b848-41ee-bfb1-8fa67285fee1",
      "name": "Asha Rao",
      "username": "asha.rao",
      "avatarUrl": null
    },
    "status": "NONE",
    "current": 0,
    "longest": 0,
    "endsToday": false,
    "meToday": false,
    "partnerToday": false,
    "since": "2026-12-21T23:39:04.547Z"
  }
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | `INVITE_NOT_FOUND` | Not mine, answered, or expired |

## DELETE /users/me/buddies/invites/{inviteId}: Cancel an invite I sent

- **Method and path:** `DELETE /api/v1/users/me/buddies/invites/{inviteId}`
- **Access:** Any signed-in user.
- **What it does:** Cancels my invite. Nothing happens when it was already answered.
- **Database:** Updates the invite.

**Success response:** `204 No Content`, no body.

## DELETE /users/me/buddies/{buddyId}: End a streak together

- **Method and path:** `DELETE /api/v1/users/me/buddies/{buddyId}`
- **Access:** Any signed-in user.
- **What it does:** Ends it for both. Blocking someone also ends it.
- **Database:** Marks the pair ended.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: none

**Example request (Ended)**

```http
DELETE /api/v1/users/me/buddies/{buddyId} HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Ended):** `204 No Content`, no body.

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | `BUDDY_NOT_FOUND` | Not mine or already ended |

## GET /users/me/challenges: My challenges

- **Method and path:** `GET /api/v1/users/me/challenges`
- **Access:** Any signed-in user.
- **What it does:** Waiting and running challenges, and those that ended in the last 30 days. Scores are live while one runs.
- **Database:** Reads only.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: none

**Example request (One waiting, one running)**

```http
GET /api/v1/users/me/challenges HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (One waiting, one running):** `200 OK`

```json
{
  "items": [
    {
      "challengeId": "d26c67d0-f240-441a-8707-0682f1859451",
      "kind": "LIFT",
      "exercise": "BENCH_PRESS",
      "title": "Best bench press",
      "days": 3,
      "status": "PENDING",
      "mine": false,
      "opponent": {
        "userId": "92a82ed8-d902-404c-8eae-a393ee458033",
        "name": "Meera Iyer",
        "username": "meera.iyer",
        "avatarUrl": null
      },
      "startDate": null,
      "endDate": null,
      "daysLeft": null,
      "answerBy": "2026-12-25",
      "me": null,
      "them": null,
      "result": null
    },
    {
      "challengeId": "034614b5-b02b-4617-936a-676ad58e62c1",
      "kind": "CHECK_INS",
      "exercise": null,
      "title": "Most check-ins",
      "days": 7,
      "status": "ACTIVE",
      "mine": true,
      "opponent": {
        "userId": "483a05fa-a4f4-43ab-85b6-c89fc008bea1",
        "name": "Ravi Kumar",
        "username": "ravi.kumar",
        "avatarUrl": null
      },
      "startDate": "2026-12-22",
      "endDate": "2026-12-28",
      "daysLeft": 7,
      "answerBy": null,
      "me": {
        "value": 0,
        "text": "0 check-ins"
      },
      "them": {
        "value": 0,
        "text": "0 check-ins"
      },
      "result": null
    }
  ]
}
```

## POST /users/me/challenges: Challenge a friend

- **Method and path:** `POST /api/v1/users/me/challenges`
- **Access:** Any signed-in user.
- **What it does:** Asks a friend (or a partner in a streak together). They get a phone notification and an email, and have 3 days to accept. LIFT needs `exercise`, a key from GET /users/me/exercises.
- **Database:** Writes the challenge.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: `{ "userId": "uuid", "kind": "CHECK_INS" or "LIFT", "exercise"?: "BENCH_PRESS", "days": 3, 7 or 14 }`

**Example request (Most check-ins)**

```http
POST /api/v1/users/me/challenges HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "userId": "<userId>",
  "kind": "CHECK_INS",
  "days": 7
}
```

**Success response (Most check-ins):** `201 Created`

```json
{
  "challengeId": "034614b5-b02b-4617-936a-676ad58e62c1",
  "kind": "CHECK_INS",
  "exercise": null,
  "title": "Most check-ins",
  "days": 7,
  "status": "PENDING",
  "mine": true,
  "opponent": {
    "userId": "483a05fa-a4f4-43ab-85b6-c89fc008bea1",
    "name": "Ravi Kumar",
    "username": "ravi.kumar",
    "avatarUrl": null
  },
  "startDate": null,
  "endDate": null,
  "daysLeft": null,
  "answerBy": "2026-12-25",
  "me": null,
  "them": null,
  "result": null
}
```

**Example request (Best lift)**

```http
POST /api/v1/users/me/challenges HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "userId": "<userId>",
  "kind": "LIFT",
  "exercise": "BENCH_PRESS",
  "days": 3
}
```

**Success response (Best lift):** `201 Created`

```json
{
  "challengeId": "d26c67d0-f240-441a-8707-0682f1859451",
  "kind": "LIFT",
  "exercise": "BENCH_PRESS",
  "title": "Best bench press",
  "days": 3,
  "status": "PENDING",
  "mine": true,
  "opponent": {
    "userId": "ebbf56a3-b848-41ee-bfb1-8fa67285fee1",
    "name": "Asha Rao",
    "username": "asha.rao",
    "avatarUrl": null
  },
  "startDate": null,
  "endDate": null,
  "daysLeft": null,
  "answerBy": "2026-12-25",
  "me": null,
  "them": null,
  "result": null
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 403 | `FRIENDS_ONLY` | Not friends or partners |
| 409 | `CHALLENGE_EXISTS` | One is already waiting or running between us |
| 429 | `TOO_MANY_CHALLENGES` | 5 open at a time |

## POST /users/me/challenges/{challengeId}: Answer a challenge

- **Method and path:** `POST /api/v1/users/me/challenges/{challengeId}`
- **Access:** Any signed-in user.
- **What it does:** Accepting starts it today; the creator is told. Declining tells them in the app only.
- **Database:** Updates the challenge.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: `{ "accept": true }`

**Example request (Accepted)**

```http
POST /api/v1/users/me/challenges/{challengeId} HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "accept": true
}
```

**Success response (Accepted):** `200 OK`

```json
{
  "challengeId": "034614b5-b02b-4617-936a-676ad58e62c1",
  "kind": "CHECK_INS",
  "exercise": null,
  "title": "Most check-ins",
  "days": 7,
  "status": "ACTIVE",
  "mine": false,
  "opponent": {
    "userId": "ebbf56a3-b848-41ee-bfb1-8fa67285fee1",
    "name": "Asha Rao",
    "username": "asha.rao",
    "avatarUrl": null
  },
  "startDate": "2026-12-22",
  "endDate": "2026-12-28",
  "daysLeft": 7,
  "answerBy": null,
  "me": {
    "value": 0,
    "text": "0 check-ins"
  },
  "them": {
    "value": 0,
    "text": "0 check-ins"
  },
  "result": null
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 404 | `CHALLENGE_NOT_FOUND` | Not sent to me, or answered |

## DELETE /users/me/challenges/{challengeId}: Cancel a challenge I sent

- **Method and path:** `DELETE /api/v1/users/me/challenges/{challengeId}`
- **Access:** Any signed-in user.
- **What it does:** Only while it waits for an answer.
- **Database:** Updates the challenge.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: none

**Example request (Cancelled)**

```http
DELETE /api/v1/users/me/challenges/{challengeId} HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Cancelled):** `204 No Content`, no body.

## POST /users/me/streak/pause: Pause my streak

- **Method and path:** `POST /api/v1/users/me/streak/pause`
- **Access:** Any signed-in user.
- **What it does:** Sick or away: paused days neither count nor break the streak (like a gym holiday). Starts today, or tomorrow when I already checked in today. Up to 7 days at a time and 7 days a calendar month. Returns my streak.
- **Database:** Writes a pause.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: `{ "days": 1 to 7 }`

**Example request (Paused for 3 days)**

```http
POST /api/v1/users/me/streak/pause HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "days": 3
}
```

**Success response (Paused for 3 days):** `200 OK`

```json
{
  "status": "ALIVE",
  "currentStreak": 12,
  "longestStreak": 12,
  "totalCheckIns": 40,
  "lastCheckInDate": "2026-12-21",
  "streakStartDate": "2026-12-10",
  "checkedInToday": false,
  "restDay": {
    "enabled": true,
    "pending": false,
    "availableFrom": null
  },
  "badges": [],
  "nextBadge": {
    "code": "STREAK_14",
    "name": "Two Weeks",
    "description": "Checked in 14 days in a row",
    "threshold": 14,
    "daysToGo": 2
  },
  "pause": {
    "startDate": "2026-12-22",
    "endDate": "2026-12-24",
    "active": true
  },
  "pauseDaysLeft": 4
}
```

**Example request (No streak)**

```http
POST /api/v1/users/me/streak/pause HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "days": 3
}
```

**Error response (No streak):** `409 Conflict`

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "code": "STREAK_NOT_ACTIVE",
  "message": "There is no streak to pause. Check in to start one.",
  "path": "/api/v1/users/me/streak/pause",
  "timestamp": "2026-12-21T23:39:04.653Z",
  "requestId": "5f9b21bc-f986-4f0d-86c7-b2806a9545c8"
}
```

**Errors**

| Status | Code | When |
|---|---|---|
| 409 | `STREAK_NOT_ACTIVE` | No running streak |
| 409 | `PAUSE_EXISTS` | Already paused |
| 409 | `PAUSE_LIMIT` | Over 7 days this month |
| 409 | `PAUSE_TOO_LONG` | More than 7 days |

## DELETE /users/me/streak/pause: End my pause

- **Method and path:** `DELETE /api/v1/users/me/streak/pause`
- **Access:** Any signed-in user.
- **What it does:** Today stops being paused, so a check-in today counts. A pause that has not started is removed. Returns my streak.
- **Database:** Deletes or shortens the pause.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: none

**Example request (Ended)**

```http
DELETE /api/v1/users/me/streak/pause HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Ended):** `200 OK`

```json
{
  "status": "NONE",
  "currentStreak": 0,
  "longestStreak": 0,
  "totalCheckIns": 0,
  "lastCheckInDate": null,
  "streakStartDate": null,
  "checkedInToday": false,
  "restDay": {
    "enabled": true,
    "pending": false,
    "availableFrom": null
  },
  "badges": [],
  "nextBadge": {
    "code": "STREAK_3",
    "name": "Warm Up",
    "description": "Checked in 3 days in a row",
    "threshold": 3,
    "daysToGo": 3
  },
  "pause": null,
  "pauseDaysLeft": 7
}
```

## POST /users/me/notification-settings/test: Send me a test notification

- **Method and path:** `POST /api/v1/users/me/notification-settings/test`
- **Access:** Any signed-in user.
- **What it does:** Sends "Test notification" to my phones and waits up to 10 seconds for Expo's receipt. `result`: SENT, NO_DEVICE (no phone registered), NOT_CONFIGURED (the server has no push access token) or FAILED with Expo's error code, for example `InvalidCredentials` when the Firebase key is missing in Expo.
- **Database:** Reads device tokens; removes ones Expo says are gone.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |

**Request body**: none

**Example request (Server without push)**

```http
POST /api/v1/users/me/notification-settings/test HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Server without push):** `200 OK`

```json
{
  "result": "NOT_CONFIGURED",
  "devices": 0,
  "error": null
}
```
