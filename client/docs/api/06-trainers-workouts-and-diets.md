# Trainers, workouts and diet plans

Trainers, assignments, templates and plans sent to members. General rules, tokens and the error format are in [README.md](README.md).

## Endpoints

| Endpoint | Purpose | Access |
|---|---|---|
| [`POST /gyms/{gymId}/trainers`](#post-gymsgymidtrainers-invite-a-trainer) | Invite a trainer | Owner of the gym |
| [`GET /gyms/{gymId}/trainers`](#get-gymsgymidtrainers-list-trainers) | List trainers | Owner of the gym |
| [`DELETE /gyms/{gymId}/trainers/{trainerId}`](#delete-gymsgymidtrainerstrainerid-remove-a-trainer) | Remove a trainer | Owner of the gym |
| [`POST /gyms/{gymId}/trainer-invitation/accept`](#post-gymsgymidtrainer-invitationaccept-accept-a-trainer-invitation) | Accept a trainer invitation | The invited trainer |
| [`PUT /gyms/{gymId}/trainers/{trainerId}/members/{memberId}`](#put-gymsgymidtrainerstraineridmembersmemberid-assign-a-member-to-a-trainer) | Assign a member to a trainer | Owner of the gym |
| [`DELETE /gyms/{gymId}/trainers/{trainerId}/members/{memberId}`](#delete-gymsgymidtrainerstraineridmembersmemberid-unassign-a-member) | Unassign a member | Owner of the gym |
| [`GET /gyms/{gymId}/trainers/{trainerId}/members`](#get-gymsgymidtrainerstraineridmembers-a-trainers-members) | A trainer's members | Owner for any trainer; a trainer for themselves only |
| [`POST /gyms/{gymId}/trainers/{trainerId}/resend`](#post-gymsgymidtrainerstraineridresend-send-a-trainer-invitation-again) | Send a trainer invitation again | Owner of the gym |
| [`GET /gyms/{gymId}/trainer-groups`](#get-gymsgymidtrainer-groups-list-trainer-groups) | List trainer groups | Owner of the gym |
| [`POST /gyms/{gymId}/trainer-groups`](#post-gymsgymidtrainer-groups-make-a-trainer-group) | Make a trainer group | Owner of the gym |
| [`PATCH /gyms/{gymId}/trainer-groups/{groupId}`](#patch-gymsgymidtrainer-groupsgroupid-rename-a-group-or-change-its-trainer) | Rename a group or change its trainer | Owner of the gym |
| [`DELETE /gyms/{gymId}/trainer-groups/{groupId}`](#delete-gymsgymidtrainer-groupsgroupid-delete-a-trainer-group) | Delete a trainer group | Owner of the gym |
| [`GET /gyms/{gymId}/trainer-groups/{groupId}/members`](#get-gymsgymidtrainer-groupsgroupidmembers-members-of-a-group) | Members of a group | Owner of the gym |
| [`PUT /gyms/{gymId}/trainer-groups/{groupId}/members`](#put-gymsgymidtrainer-groupsgroupidmembers-add-members-to-a-group) | Add members to a group | Owner of the gym |
| [`DELETE /gyms/{gymId}/trainer-groups/{groupId}/members/{memberId}`](#delete-gymsgymidtrainer-groupsgroupidmembersmemberid-take-a-member-out-of-a-group) | Take a member out of a group | Owner of the gym |
| [`POST /gyms/{gymId}/workout-templates`](#post-gymsgymidworkout-templates-create-a-workout-template) | Create a workout template | Owner, or an active trainer of the gym |
| [`GET /gyms/{gymId}/workout-templates`](#get-gymsgymidworkout-templates-list-workout-templates) | List workout templates | Owner, or an active trainer of the gym |
| [`GET /gyms/{gymId}/workout-templates/{templateId}`](#get-gymsgymidworkout-templatestemplateid-one-workout-template) | One workout template | Owner, or an active trainer of the gym |
| [`PUT /gyms/{gymId}/workout-templates/{templateId}`](#put-gymsgymidworkout-templatestemplateid-replace-a-workout-template) | Replace a workout template | The trainer who created it, or the owner |
| [`DELETE /gyms/{gymId}/workout-templates/{templateId}`](#delete-gymsgymidworkout-templatestemplateid-delete-a-workout-template) | Delete a workout template | The trainer who created it, or the owner |
| [`POST /gyms/{gymId}/diet-templates`](#post-gymsgymiddiet-templates-create-a-diet-template) | Create a diet template | Owner, or an active trainer of the gym |
| [`GET /gyms/{gymId}/diet-templates`](#get-gymsgymiddiet-templates-list-diet-templates) | List diet templates | Owner, or an active trainer of the gym |
| [`GET /gyms/{gymId}/diet-templates/{templateId}`](#get-gymsgymiddiet-templatestemplateid-one-diet-template) | One diet template | Owner, or an active trainer of the gym |
| [`PUT /gyms/{gymId}/diet-templates/{templateId}`](#put-gymsgymiddiet-templatestemplateid-replace-a-diet-template) | Replace a diet template | The trainer who created it, or the owner |
| [`DELETE /gyms/{gymId}/diet-templates/{templateId}`](#delete-gymsgymiddiet-templatestemplateid-delete-a-diet-template) | Delete a diet template | The trainer who created it, or the owner |
| [`POST /gyms/{gymId}/members/{memberId}/plans`](#post-gymsgymidmembersmemberidplans-send-plans-to-a-member) | Send plans to a member | Owner for any active member; a trainer only for members assigned to them |
| [`GET /gyms/{gymId}/members/{memberId}/plans`](#get-gymsgymidmembersmemberidplans-a-members-plan-history) | A member's plan history | Owner for any member; a trainer only for members assigned to them |
| [`POST /gyms/{gymId}/plan-assignments/{assignmentId}/archive`](#post-gymsgymidplan-assignmentsassignmentidarchive-archive-a-sent-plan) | Archive a sent plan | Owner, or the trainer who sent it |
| [`GET /users/me/plans`](#get-usersmeplans-my-plans) | My plans | Any signed-in user |
| [`GET /users/me/plans/{assignmentId}`](#get-usersmeplansassignmentid-one-of-my-plans-in-full) | One of my plans in full | Any signed-in user for their own plans |

## POST /gyms/{gymId}/trainers: Invite a trainer

- **Method and path:** `POST /api/v1/gyms/{gymId}/trainers`
- **Access:** Owner of the gym.
- **What it does:** Creates an INVITED trainer, or reuses the row of a removed one. Give an email, a phone number, or both. An email is sent to `email` asking them to get CALFIT and sign in with Google using that address; someone who already has an account also gets a TRAINER_INVITE notification. The invitation links to the account at Google sign-in (same email) or at phone sign-in (same verified number), and the person sees it in `GET /auth/me` and must accept. No SMS is sent. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates or reuses the TRAINER membership and writes `trainer.invited`.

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
| `email` | string, email | One of email or phone | none | Trimmed and lowercased. The trainer signs in with Google using this address |
| `phone` | string, E.164 | One of email or phone | none | `+`, then 8 to 15 digits, first digit not 0. Indian numbers: `+91` and 10 digits starting with 6 to 9. Trimmed |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "Kavya Nair",
  "email": "kavya.nair@example.com",
  "phone": "+919876543212"
}
```

**Success response:** `201 Created`

```json
{
  "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
  "userId": null,
  "status": "INVITED",
  "registered": false,
  "name": "Kavya Nair",
  "username": null,
  "avatarUrl": null,
  "phone": "+919876543212",
  "phoneMasked": "+91******3212",
  "email": "kavya.nair@example.com",
  "joinedAt": null,
  "addedAt": "2026-12-13T16:17:38.530Z",
  "removedAt": null,
  "assignedMembers": 0
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `trainerId` | string, UUID | Trainer membership id |
| `userId` | string, UUID, or null | Account id; null until the person signs in |
| `status` | string: INVITED, ACTIVE or REMOVED | Trainer status |
| `registered` | boolean | true when linked to an account |
| `name` | string, or null | Name |
| `username` | string, or null | Username |
| `avatarUrl` | string, or null | Avatar URL |
| `phone` | string, E.164, or null | Full number for ACTIVE and INVITED trainers; null when removed |
| `phoneMasked` | string, or null | Masked number |
| `email` | string, or null | The invited email; null when removed or when invited by phone only |
| `joinedAt` | string, ISO 8601 date-time in UTC, or null | When the invitation was accepted |
| `addedAt` | string, ISO 8601 date-time in UTC | When first invited |
| `removedAt` | string, ISO 8601 date-time in UTC, or null | When removed |
| `assignedMembers` | integer | Active members assigned now |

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
| 409 Conflict | `TRAINER_EXISTS` | This email, number or account is already an active or invited trainer here |
| 409 Conflict | `TRAINER_IS_OWNER` | The number is the owner's own |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "name", "message": "Name must be at least 2 characters"}, {"field": "phone", "message": "Phone number must be in international format, e.g. +919876543210"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers", "timestamp": "2026-12-13T16:17:38.518Z", "requestId": "5013115d-f21c-4a90-8281-3c125edd440a"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.137Z", "requestId": "aead60a0-da16-4aef-9b64-bf35ead5ec02"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.138Z", "requestId": "bc849b1a-77da-43a5-aec7-e7ae4e997afb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.140Z", "requestId": "561f3e92-c2aa-4b6d-a077-050e4af3e182"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.143Z", "requestId": "ef714ae7-e481-462d-953d-700b7520a61a"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.146Z", "requestId": "40d4b4c8-a3e3-46e5-81b7-7ff7f1ce7aab"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.150Z", "requestId": "5786f508-12ff-4793-8b76-5c223ebfa13b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.153Z", "requestId": "07d27111-4146-4a5b-ba17-4b724d7130d8"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers", "timestamp": "2026-12-13T16:17:47.885Z", "requestId": "5b2d3361-51f7-465a-b9e5-1a4a783f3090"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/trainers", "timestamp": "2026-12-13T16:17:47.917Z", "requestId": "4bdef511-2f4a-4d6a-b6d8-3837cbbdb23c"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/trainers", "timestamp": "2026-12-13T16:17:47.923Z", "requestId": "74bdb37e-f25a-4b96-b152-747745459cfc"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers", "timestamp": "2026-12-13T16:17:47.877Z", "requestId": "9ea68e58-2f0f-482d-b829-672ee4853f44"}
{"statusCode": 409, "error": "Conflict", "code": "TRAINER_EXISTS", "message": "This person is already a trainer in this gym or has a pending trainer invitation.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers", "timestamp": "2026-12-13T16:17:38.542Z", "requestId": "c08aaf18-e69d-4799-9021-5769972912cc"}
{"statusCode": 409, "error": "Conflict", "code": "TRAINER_IS_OWNER", "message": "You own this gym, so you can already create and send plans yourself.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers", "timestamp": "2026-12-13T16:17:38.548Z", "requestId": "abe677ce-3157-45d6-b775-5957a1cc76af"}
```

## GET /gyms/{gymId}/trainers: List trainers

- **Method and path:** `GET /api/v1/gyms/{gymId}/trainers`
- **Access:** Owner of the gym.
- **What it does:** ACTIVE and INVITED unless `status` says otherwise, by name. Works in read-only and suspended gyms.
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
| `status` | string | No | ACTIVE and INVITED | `ACTIVE`, `INVITED` or `REMOVED`; any case |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, opaque | No | none | At most 400 characters. `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
      "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
      "status": "ACTIVE",
      "registered": true,
      "name": "Kavya Nair",
      "username": "kavya.nair",
      "avatarUrl": null,
      "phone": "+919876543212",
      "phoneMasked": "+91******3212",
      "email": "kavya.nair@example.com",
      "joinedAt": "2026-12-13T16:17:38.579Z",
      "addedAt": "2026-12-13T16:17:38.530Z",
      "removedAt": null,
      "assignedMembers": 1
    },
    {
      "trainerId": "cdb6f5be-aa1c-4b0d-8f8d-6d7e9693e652",
      "userId": null,
      "status": "INVITED",
      "registered": false,
      "name": "Rahul Mehta",
      "username": null,
      "avatarUrl": null,
      "phone": "+919876543218",
      "phoneMasked": "+91******3218",
      "email": null,
      "joinedAt": null,
      "addedAt": "2026-12-13T16:17:43.059Z",
      "removedAt": null,
      "assignedMembers": 0
    }
  ],
  "nextCursor": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].trainerId` | string, UUID | Trainer membership id |
| `items[].userId` | string, UUID, or null | Account id; null until the person signs in |
| `items[].status` | string: INVITED, ACTIVE or REMOVED | Trainer status |
| `items[].registered` | boolean | true when linked to an account |
| `items[].name` | string, or null | Name |
| `items[].username` | string, or null | Username |
| `items[].avatarUrl` | string, or null | Avatar URL |
| `items[].phone` | string, E.164, or null | Full number for ACTIVE and INVITED trainers; null when removed |
| `items[].phoneMasked` | string, or null | Masked number |
| `items[].email` | string, or null | The invited email; null when removed or when invited by phone only |
| `items[].joinedAt` | string, ISO 8601 date-time in UTC, or null | When the invitation was accepted |
| `items[].addedAt` | string, ISO 8601 date-time in UTC | When first invited |
| `items[].removedAt` | string, ISO 8601 date-time in UTC, or null | When removed |
| `items[].assignedMembers` | integer | Active members assigned now |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | status, limit or cursor breaks a rule |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "status", "message": "Invalid option: expected one of \"ACTIVE\"|\"INVITED\"|\"REMOVED\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers", "timestamp": "2026-12-13T16:17:43.082Z", "requestId": "62d48b26-daac-4a66-ae82-c4c8db4b30fa"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.155Z", "requestId": "a79bc849-aeed-481c-a3fe-f2731a1e09e1"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.156Z", "requestId": "fc96c987-52d7-4936-adb7-c383e502c78c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.158Z", "requestId": "66e15754-d8f1-4d7d-b2af-2e6184c9ef10"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.161Z", "requestId": "bd4d1766-9e33-4d36-882e-07f06f0c570d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.164Z", "requestId": "b210995f-7e93-4be3-83a9-ec539f809090"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.168Z", "requestId": "14e94769-0223-4725-9463-4a96b3d1cd08"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers", "timestamp": "2026-12-13T16:17:36.171Z", "requestId": "bb487a20-f71e-4204-ae44-7a6d606d5399"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers", "timestamp": "2026-12-13T16:17:47.936Z", "requestId": "46a11d97-0f53-483f-8b4a-f4a85f62bc67"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers", "timestamp": "2026-12-13T16:17:47.931Z", "requestId": "9cfc1602-c182-4578-a891-dfd8acf09b1e"}
```

## DELETE /gyms/{gymId}/trainers/{trainerId}: Remove a trainer

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/trainers/{trainerId}`
- **Access:** Owner of the gym.
- **What it does:** Their member assignments are deleted. Templates they wrote and plans they sent are kept. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Sets the trainer REMOVED, deletes the assignments and writes `trainer.removed`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `trainerId` | string, UUID | Yes | Trainer membership id (`trainerId`), not a user id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/cdb6f5be-aa1c-4b0d-8f8d-6d7e9693e652 HTTP/1.1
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
| 404 Not Found | `TRAINER_NOT_FOUND` | No trainer with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `TRAINER_NOT_REMOVABLE` | The trainer is not active or invited |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d", "timestamp": "2026-12-13T16:17:36.172Z", "requestId": "8cd5e011-adf5-40fb-8ec4-e551c2a2cf0d"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d", "timestamp": "2026-12-13T16:17:36.174Z", "requestId": "9b00a6c0-ed81-47b0-bf60-f36fb66c1287"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d", "timestamp": "2026-12-13T16:17:36.175Z", "requestId": "4909a87c-b206-4baf-904e-891f1581413f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d", "timestamp": "2026-12-13T16:17:36.178Z", "requestId": "f6874040-4ca4-4b5c-9f41-98de4af49da0"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d", "timestamp": "2026-12-13T16:17:36.182Z", "requestId": "77f03d1b-5829-4748-96ed-e1897c8e6591"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d", "timestamp": "2026-12-13T16:17:36.186Z", "requestId": "632c9f45-3d77-40dc-937d-4bd232e22312"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d", "timestamp": "2026-12-13T16:17:36.190Z", "requestId": "ff9c2c5f-236b-4861-9ef9-b5eaae9088f5"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.993Z", "requestId": "fbfa8d98-37a2-40db-8c5f-d4704bec8608"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/trainers/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.017Z", "requestId": "1dbf8bf4-5df5-447e-a0fb-2ba03097a0be"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/trainers/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.023Z", "requestId": "ada06542-c784-4a23-b60b-2580534b151f"}
{"statusCode": 404, "error": "Not Found", "code": "TRAINER_NOT_FOUND", "message": "Trainer not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.878Z", "requestId": "a2c36918-2957-4a0a-8e01-41e42b266ef8"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:47.987Z", "requestId": "f168c655-2352-49ed-a0c8-5cca05b0bf86"}
{"statusCode": 409, "error": "Conflict", "code": "TRAINER_NOT_REMOVABLE", "message": "Only active or invited trainers can be removed.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/cdb6f5be-aa1c-4b0d-8f8d-6d7e9693e652", "timestamp": "2026-12-13T16:17:43.872Z", "requestId": "3a3e6711-0d86-4d2e-a9a3-dfccfc45bea9"}
```

## POST /gyms/{gymId}/trainer-invitation/accept: Accept a trainer invitation

- **Method and path:** `POST /api/v1/gyms/{gymId}/trainer-invitation/accept`
- **Access:** The invited trainer.
- **What it does:** No request body. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Sets the trainer ACTIVE and writes `trainer.accepted`.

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
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-invitation/accept HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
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
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `INVITATION_NOT_FOUND` | This person has no open trainer invitation here |
| 409 Conflict | `ALREADY_TRAINER` | Already an active trainer here |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:36.191Z", "requestId": "28e54a77-acaa-4023-ab14-9812ddab1bb7"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:36.192Z", "requestId": "053760c8-bc44-411c-a780-f07a272d4577"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:36.194Z", "requestId": "8dd738bf-e03e-403f-9d95-920de42fd86b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:36.197Z", "requestId": "04b91230-874d-4614-ba04-3962b666b325"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:36.201Z", "requestId": "5a403096-201a-4537-bd9a-243578fb2048"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:36.205Z", "requestId": "a8d81d33-1cf4-4b69-80a1-18ee2f3c9db4"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:36.209Z", "requestId": "5831fd04-2353-4e69-8efd-7fabb03c6b56"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:45.768Z", "requestId": "ef0249db-a50e-408e-8eb9-e4fbfdb357c9"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:45.779Z", "requestId": "d1e471f3-bf18-4cee-af05-69e07ab92e7a"}
{"statusCode": 404, "error": "Not Found", "code": "INVITATION_NOT_FOUND", "message": "No invitation found for you in this gym.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:38.573Z", "requestId": "1d3d58db-ffc8-4c37-8e49-82fd89915991"}
{"statusCode": 409, "error": "Conflict", "code": "ALREADY_TRAINER", "message": "You are already a trainer in this gym.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-invitation/accept", "timestamp": "2026-12-13T16:17:38.589Z", "requestId": "ef933d0e-67f8-406a-a703-2e7be270f459"}
```

## PUT /gyms/{gymId}/trainers/{trainerId}/members/{memberId}: Assign a member to a trainer

- **Method and path:** `PUT /api/v1/gyms/{gymId}/trainers/{trainerId}/members/{memberId}`
- **Access:** Owner of the gym.
- **What it does:** Both must be ACTIVE. A member can have several trainers. Answers 201 when assigned now and 200 when already assigned. No request body. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the assignment and writes `trainer.member_assigned`. Nothing is written when it exists.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `trainerId` | string, UUID | Yes | Trainer membership id (`trainerId`), not a user id |
| `memberId` | string, UUID | Yes | Membership id (`memberId`), not a user id |

**Query parameters**: none

**Request body**: none

**Example request (Assigned now (201))**

```http
PUT /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/members/1863af0b-5c0c-4539-91d1-42160769ef85 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Assigned now (201)):** `201 Created`

```json
{
  "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
  "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
  "assignedAt": "2026-12-13T16:17:43.017Z",
  "created": true
}
```

**Example request (Already assigned (200))**

```http
PUT /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/members/1863af0b-5c0c-4539-91d1-42160769ef85 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (Already assigned (200)):** `200 OK`

```json
{
  "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
  "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
  "assignedAt": "2026-12-13T16:17:43.017Z",
  "created": false
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `trainerId` | string, UUID | Trainer membership id |
| `memberId` | string, UUID | Membership id |
| `assignedAt` | string, ISO 8601 date-time in UTC | When assigned |
| `created` | boolean | true when this call made the assignment |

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
| 404 Not Found | `TRAINER_NOT_FOUND` | No trainer with this id in this gym |
| 404 Not Found | `MEMBER_NOT_FOUND` | No member with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `MEMBER_NOT_ACTIVE` | The member is not active |
| 409 Conflict | `TRAINER_NOT_ACTIVE` | The trainer has not accepted yet, or was removed |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.211Z", "requestId": "8023f35d-f46d-492c-be18-679bb5af25c3"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.212Z", "requestId": "a9309745-23e6-4389-8c51-02f4ff3c3c42"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.214Z", "requestId": "8c48bd37-699b-4e8b-a0b3-8a95d23c4c2c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.218Z", "requestId": "74918808-1150-43ce-b4b6-a21923277532"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.221Z", "requestId": "980424b6-b7b8-480b-b65b-e4427353ec41"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.225Z", "requestId": "c8a93a0a-5282-4b4c-b86a-a370548afca2"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.229Z", "requestId": "ed695771-4cae-445f-9b71-6e81d6220ad1"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.035Z", "requestId": "7e184b6f-a4cc-4ed2-941b-edef6f3259e8"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.057Z", "requestId": "e5da54df-c106-4e8a-9f6d-9286a05824c2"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.065Z", "requestId": "bb3e3b83-e51d-4d51-af58-939465ff085c"}
{"statusCode": 404, "error": "Not Found", "code": "TRAINER_NOT_FOUND", "message": "Trainer not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/00000000-0000-4000-8000-000000000000/members/1863af0b-5c0c-4539-91d1-42160769ef85", "timestamp": "2026-12-13T16:17:43.034Z", "requestId": "198c93d3-bee5-4dbc-8a86-2f9706031b33"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBER_NOT_FOUND", "message": "Member not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.041Z", "requestId": "96ce0fb7-9da5-4764-bc3f-9622d2f97e3b"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.030Z", "requestId": "704e2125-d87d-4725-ba2d-2c132b686eea"}
{"statusCode": 409, "error": "Conflict", "code": "MEMBER_NOT_ACTIVE", "message": "Only active members can be assigned to a trainer.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/members/b22f7085-7563-4a60-84ef-70edcfb12194", "timestamp": "2026-12-13T16:17:43.049Z", "requestId": "3e216e18-61b5-47f7-a483-30761117ed30"}
{"statusCode": 409, "error": "Conflict", "code": "TRAINER_NOT_ACTIVE", "message": "Members can only be assigned to active trainers.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/cdb6f5be-aa1c-4b0d-8f8d-6d7e9693e652/members/1863af0b-5c0c-4539-91d1-42160769ef85", "timestamp": "2026-12-13T16:17:43.068Z", "requestId": "722ea432-8f91-436e-9034-a5b724c8724b"}
```

## DELETE /gyms/{gymId}/trainers/{trainerId}/members/{memberId}: Unassign a member

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/trainers/{trainerId}/members/{memberId}`
- **Access:** Owner of the gym.
- **What it does:** Plans already sent are kept. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Deletes the assignment and writes `trainer.member_unassigned`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `trainerId` | string, UUID | Yes | Trainer membership id (`trainerId`), not a user id |
| `memberId` | string, UUID | Yes | Membership id (`memberId`), not a user id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/members/1863af0b-5c0c-4539-91d1-42160769ef85 HTTP/1.1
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
| 404 Not Found | `TRAINER_ASSIGNMENT_NOT_FOUND` | The member is not assigned to this trainer |
| 404 Not Found | `TRAINER_NOT_FOUND` | No trainer with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.230Z", "requestId": "9f5ae076-3333-4397-a1c9-a5cd1e5faf8b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.231Z", "requestId": "ee9e7b01-c110-45b9-8da0-7d347bee30e8"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.233Z", "requestId": "e77315c7-8a20-498d-8826-fcb3100cb879"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.236Z", "requestId": "e2a14a88-c9c1-4101-b76a-c0cffb3d6fa0"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.239Z", "requestId": "aa5db7e4-72be-4ce3-b26e-dd12b01fe8d6"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.243Z", "requestId": "750e6867-bb9d-4fbd-9f2f-ee7d9de32e88"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", "timestamp": "2026-12-13T16:17:36.246Z", "requestId": "dbcb58f6-fe2e-4ac8-bdcc-6a6c0e183417"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.078Z", "requestId": "a116be54-0fa8-4c26-945e-9bc4f944fcff"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.101Z", "requestId": "19407eb7-b96d-43fe-827d-4c9b034dfa57"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.107Z", "requestId": "60b49df6-e489-4e3c-80ea-2dcdc3e71995"}
{"statusCode": 404, "error": "Not Found", "code": "TRAINER_ASSIGNMENT_NOT_FOUND", "message": "This member is not assigned to this trainer.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/members/1863af0b-5c0c-4539-91d1-42160769ef85", "timestamp": "2026-12-13T16:17:43.836Z", "requestId": "371fb347-a2d5-4948-a9c9-9511651ad254"}
{"statusCode": 404, "error": "Not Found", "code": "TRAINER_NOT_FOUND", "message": "Trainer not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/00000000-0000-4000-8000-000000000000/members/1863af0b-5c0c-4539-91d1-42160769ef85", "timestamp": "2026-12-13T16:17:43.842Z", "requestId": "1c71e17d-59a9-4cb9-a3d3-e2dcaa79f211"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/00000000-0000-4000-8000-000000000000/members/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.070Z", "requestId": "ec09bb95-e012-4766-9b8a-d192f5ba2ce2"}
```

## GET /gyms/{gymId}/trainers/{trainerId}/members: A trainer's members

- **Method and path:** `GET /api/v1/gyms/{gymId}/trainers/{trainerId}/members`
- **Access:** Owner for any trainer; a trainer for themselves only.
- **What it does:** Active members only, by name, without phone numbers: those given to the trainer one by one and those in the trainer's groups, each once. A trainer sends `me` as `trainerId`; another trainer's id answers `GYM_FORBIDDEN`. Works in read-only and suspended gyms.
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
| `trainerId` | string, UUID | Yes | Trainer membership id (`trainerId`), not a user id |

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, opaque | No | none | At most 400 characters. `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request (The trainer, with "me")**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/me/members HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (The trainer, with "me"):** `200 OK`

```json
{
  "items": [
    {
      "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
      "userId": "3f6433e4-16fa-474b-827c-880bfb4d102b",
      "name": "Rohan Verma",
      "username": "rohan.verma",
      "avatarUrl": null,
      "assignedAt": "2026-12-13T16:17:43.017Z",
      "direct": true,
      "groups": ["Morning batch"]
    }
  ],
  "nextCursor": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].memberId` | string, UUID | Membership id |
| `items[].userId` | string, UUID, or null | Account id |
| `items[].name` | string, or null | Name |
| `items[].username` | string, or null | Username |
| `items[].avatarUrl` | string, or null | Avatar URL |
| `items[].assignedAt` | string, ISO 8601 date-time in UTC | When first given to the trainer, one by one or through a group |
| `items[].direct` | boolean | true when given one by one; only these can be unassigned with DELETE …/members/{memberId} |
| `items[].groups` | array of strings | Names of the trainer's groups the member is in, by name |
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
| 404 Not Found | `TRAINER_NOT_FOUND` | No trainer with this id in this gym, or an owner who is not a trainer used "me" |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "cursor", "message": "Invalid cursor"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/members", "timestamp": "2026-12-13T16:17:43.102Z", "requestId": "66eb18a2-2b0c-4751-95c9-e47f03239a46"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members", "timestamp": "2026-12-13T16:17:36.248Z", "requestId": "b78459e1-a0ec-485f-80b8-bb2f12835ac6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members", "timestamp": "2026-12-13T16:17:36.249Z", "requestId": "21168867-3a0e-4d9f-a865-ddb46e83fb33"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members", "timestamp": "2026-12-13T16:17:36.251Z", "requestId": "4a00df36-c087-453e-acba-78c76b4c9e73"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members", "timestamp": "2026-12-13T16:17:36.254Z", "requestId": "cf005d36-a389-410d-aa8c-20028a7305a0"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members", "timestamp": "2026-12-13T16:17:36.258Z", "requestId": "9421f9d9-fafc-4c21-99dd-e47aac0131e1"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members", "timestamp": "2026-12-13T16:17:36.262Z", "requestId": "320d7e76-f94f-4423-8642-bbb92cdcd884"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/trainers/2c5ea4c0-4067-11e9-8bad-9b1deb4d3b7d/members", "timestamp": "2026-12-13T16:17:36.266Z", "requestId": "c8a1045b-9f5a-42de-a931-efd3747660e5"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/015637e4-cbd2-47c4-a975-2e9af05eb8f3/members", "timestamp": "2026-12-13T16:17:48.129Z", "requestId": "bbf28989-ab68-4ed8-bef1-175cc10d5bee"}
{"statusCode": 404, "error": "Not Found", "code": "TRAINER_NOT_FOUND", "message": "Trainer not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/00000000-0000-4000-8000-000000000000/members", "timestamp": "2026-12-13T16:17:43.108Z", "requestId": "347c5d51-bf83-4280-8533-6e3a280ce0e8"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/trainers/015637e4-cbd2-47c4-a975-2e9af05eb8f3/members", "timestamp": "2026-12-13T16:17:48.119Z", "requestId": "7dbaeb34-cad4-4563-833b-13e0b2df7328"}
```

## POST /gyms/{gymId}/trainers/{trainerId}/resend: Send a trainer invitation again

- **Method and path:** `POST /api/v1/gyms/{gymId}/trainers/{trainerId}/resend`
- **Access:** Owner of the gym.
- **What it does:** Sends the invitation email again, and the notification for someone with an account. Only for INVITED trainers, once every 5 minutes. Refused in read-only and suspended gyms.
- **Database:** Writes `trainer.invite_resent`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `trainerId` | string, UUID | Yes | Trainer membership id (`trainerId`), not a user id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainers/6a612026-9826-4f10-9dd2-279c5b6a2e97/resend HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "sent": true
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `sent` | boolean | Always true |

**Error responses**

| Status | Code | When |
|---|---|---|
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `TRAINER_NOT_FOUND` | No trainer with this id in this gym |
| 404 Not Found | `INVITATION_NOT_FOUND` | The trainer has already accepted or was removed |
| 429 Too Many Requests | `INVITE_SENT_RECENTLY` | Sent less than 5 minutes ago |

## GET /gyms/{gymId}/trainer-groups: List trainer groups

- **Method and path:** `GET /api/v1/gyms/{gymId}/trainer-groups`
- **Access:** Owner of the gym.
- **What it does:** Groups of members, each looked after by one trainer, by name. A trainer sees every ACTIVE member of their groups in `GET …/trainers/me/members` and can send them plans. Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-groups HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "groupId": "0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10",
      "name": "Morning batch",
      "trainer": {
        "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
        "name": "Kavya Nair",
        "avatarUrl": null
      },
      "memberCount": 1,
      "createdAt": "2027-01-03T06:10:12.481Z"
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | Every group of the gym, at most 50. Each has the fields of `POST /gyms/{gymId}/trainer-groups` |

**Error responses**

| Status | Code | When |
|---|---|---|
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

## POST /gyms/{gymId}/trainer-groups: Make a trainer group

- **Method and path:** `POST /api/v1/gyms/{gymId}/trainer-groups`
- **Access:** Owner of the gym.
- **What it does:** Makes a group, with a trainer or none yet, and optionally its first members. Up to 50 groups a gym. Refused in read-only and suspended gyms.
- **Database:** Creates the group and its member rows; writes `trainer_group.created`.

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
| `name` | string | Yes | none | 2 to 40 characters after trimming; unique in the gym |
| `trainerId` | string, UUID, or null | No | null | An ACTIVE trainer of the gym |
| `memberIds` | array of UUIDs | No | none | 1 to 500 ACTIVE members of the gym; repeats are dropped |

Unknown fields are refused (`VALIDATION_FAILED`).

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-groups HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "name": "Morning batch",
  "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
  "memberIds": ["1863af0b-5c0c-4539-91d1-42160769ef85"]
}
```

**Success response:** `201 Created`

```json
{
  "groupId": "0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10",
  "name": "Morning batch",
  "trainer": {
    "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
    "name": "Kavya Nair",
    "avatarUrl": null
  },
  "memberCount": 1,
  "createdAt": "2027-01-03T06:10:12.481Z"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `groupId` | string, UUID | Group id |
| `name` | string | Name, unique in the gym |
| `trainer` | object, or null | The trainer who looks after the group; null when none is chosen yet or they were removed |
| `trainer.trainerId` | string, UUID | Trainer membership id |
| `trainer.name` | string, or null | Name |
| `trainer.avatarUrl` | string, or null | Avatar URL |
| `memberCount` | integer | ACTIVE members in the group |
| `createdAt` | string, ISO 8601 date-time in UTC | When made |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A field is missing or breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 409 Conflict | `GROUP_NAME_TAKEN` | The gym already has a group with this name |
| 409 Conflict | `TOO_MANY_GROUPS` | The gym already has 50 groups |
| 409 Conflict | `TRAINER_NOT_ACTIVE` | `trainerId` is not an ACTIVE trainer of the gym |
| 409 Conflict | `MEMBER_NOT_ACTIVE` | A `memberIds` entry is not an ACTIVE member of the gym |

## PATCH /gyms/{gymId}/trainer-groups/{groupId}: Rename a group or change its trainer

- **Method and path:** `PATCH /api/v1/gyms/{gymId}/trainer-groups/{groupId}`
- **Access:** Owner of the gym.
- **What it does:** Changes the name, the trainer, or both. `trainerId` null leaves the group without a trainer; the old trainer stops seeing members who were theirs only through this group. Refused in read-only and suspended gyms.
- **Database:** Updates the group; writes `trainer_group.trainer_changed` when the trainer changes.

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
| `groupId` | string, UUID | Yes | Group id. A value that is not a UUID answers `GROUP_NOT_FOUND` |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `name` | string | One of name or trainerId | none | 2 to 40 characters after trimming; unique in the gym |
| `trainerId` | string, UUID, or null | One of name or trainerId | none | An ACTIVE trainer of the gym, or null |

Unknown fields are refused (`VALIDATION_FAILED`).

**Example request**

```http
PATCH /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-groups/0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97"
}
```

**Success response:** `200 OK`

```json
{
  "groupId": "0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10",
  "name": "Morning batch",
  "trainer": {
    "trainerId": "6a612026-9826-4f10-9dd2-279c5b6a2e97",
    "name": "Kavya Nair",
    "avatarUrl": null
  },
  "memberCount": 1,
  "createdAt": "2027-01-03T06:10:12.481Z"
}
```

**Response fields**

Same as `POST /gyms/{gymId}/trainer-groups`.

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A field is missing or breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `GROUP_NOT_FOUND` | No group with this id in this gym |
| 409 Conflict | `GROUP_NAME_TAKEN` | Another group has this name |
| 409 Conflict | `TRAINER_NOT_ACTIVE` | `trainerId` is not an ACTIVE trainer of the gym |

## DELETE /gyms/{gymId}/trainer-groups/{groupId}: Delete a trainer group

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/trainer-groups/{groupId}`
- **Access:** Owner of the gym.
- **What it does:** Deletes the group. Its members stay in the gym and keep their plans; members given to the trainer one by one stay theirs. Refused in read-only and suspended gyms.
- **Database:** Deletes the group and its member rows; writes `trainer_group.deleted`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `groupId` | string, UUID | Yes | Group id. A value that is not a UUID answers `GROUP_NOT_FOUND` |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-groups/0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `204 No Content`

**Error responses**

| Status | Code | When |
|---|---|---|
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `GROUP_NOT_FOUND` | No group with this id in this gym |

## GET /gyms/{gymId}/trainer-groups/{groupId}/members: Members of a group

- **Method and path:** `GET /api/v1/gyms/{gymId}/trainer-groups/{groupId}/members`
- **Access:** Owner of the gym.
- **What it does:** ACTIVE members of the group, by name, without phone numbers. Works in read-only and suspended gyms.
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
| `groupId` | string, UUID | Yes | Group id. A value that is not a UUID answers `GROUP_NOT_FOUND` |

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, opaque | No | none | `nextCursor` of the previous page |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-groups/0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10/members HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "memberId": "1863af0b-5c0c-4539-91d1-42160769ef85",
      "userId": "3f6433e4-16fa-474b-827c-880bfb4d102b",
      "name": "Rohan Verma",
      "username": "rohan.verma",
      "avatarUrl": null,
      "addedAt": "2027-01-03T06:10:12.481Z"
    }
  ],
  "nextCursor": null
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items[].memberId` | string, UUID | Membership id |
| `items[].userId` | string, UUID, or null | Account id |
| `items[].name` | string, or null | Name |
| `items[].username` | string, or null | Username |
| `items[].avatarUrl` | string, or null | Avatar URL |
| `items[].addedAt` | string, ISO 8601 date-time in UTC | When added to the group |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | limit or cursor breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 404 Not Found | `GROUP_NOT_FOUND` | No group with this id in this gym |

## PUT /gyms/{gymId}/trainer-groups/{groupId}/members: Add members to a group

- **Method and path:** `PUT /api/v1/gyms/{gymId}/trainer-groups/{groupId}/members`
- **Access:** Owner of the gym.
- **What it does:** Adds members to the group; those already in it are skipped. A member can be in several groups. Refused in read-only and suspended gyms.
- **Database:** Creates group member rows.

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
| `groupId` | string, UUID | Yes | Group id. A value that is not a UUID answers `GROUP_NOT_FOUND` |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `memberIds` | array of UUIDs | Yes | none | 1 to 500 ACTIVE members of the gym; repeats are dropped |

Unknown fields are refused (`VALIDATION_FAILED`).

**Example request**

```http
PUT /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-groups/0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10/members HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "memberIds": ["1863af0b-5c0c-4539-91d1-42160769ef85"]
}
```

**Success response:** `200 OK`

```json
{
  "added": 1
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `added` | integer | Members newly added; those already in the group are not counted |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | A field is missing or breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `GROUP_NOT_FOUND` | No group with this id in this gym |
| 409 Conflict | `MEMBER_NOT_ACTIVE` | A `memberIds` entry is not an ACTIVE member of the gym |

## DELETE /gyms/{gymId}/trainer-groups/{groupId}/members/{memberId}: Take a member out of a group

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/trainer-groups/{groupId}/members/{memberId}`
- **Access:** Owner of the gym.
- **What it does:** Takes the member out of the group. Their plans stay. Refused in read-only and suspended gyms.
- **Database:** Deletes the group member row.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `groupId` | string, UUID | Yes | Group id. A value that is not a UUID answers `GROUP_NOT_FOUND` |
| `memberId` | string, UUID | Yes | Membership id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/trainer-groups/0b8f6c2e-41f5-4c1a-9d43-5e2b7a9c1d10/members/1863af0b-5c0c-4539-91d1-42160769ef85 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `204 No Content`

**Error responses**

| Status | Code | When |
|---|---|---|
| 401 Unauthorized | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED` | As for every signed-in endpoint |
| 403 Forbidden | `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETED` | The account is suspended or deleted |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but not the owner |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `GROUP_NOT_FOUND` | No group with this id in this gym |
| 404 Not Found | `MEMBER_NOT_IN_GROUP` | The member is not in this group |

## POST /gyms/{gymId}/workout-templates: Create a workout template

- **Method and path:** `POST /api/v1/gyms/{gymId}/workout-templates`
- **Access:** Owner, or an active trainer of the gym.
- **What it does:** A template is shared by the staff of the gym. A gym can have 200 workout templates. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the template and its exercises. Templates are not written to the audit log.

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
| `description` | string | No | null | At most 1000 characters; line breaks allowed |
| `exercises` | array of objects | Yes | none | 1 to 100 exercises, kept in this order |
| `exercises[].dayLabel` | string | No | `Day 1` | 1 to 30 characters; one line |
| `exercises[].exerciseName` | string | Yes | none | 1 to 80 characters; one line |
| `exercises[].sets` | integer | Yes | none | 1 to 20 |
| `exercises[].reps` | string | Yes | none | `10` or a range like `8-12`; up to 3 digits each; the first may not be larger |
| `exercises[].restSeconds` | integer | No | null | 0 to 600 |
| `exercises[].notes` | string | No | null | At most 300 characters; line breaks allowed |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Push Pull Legs",
  "description": "Three day split",
  "exercises": [
    {
      "dayLabel": "Day 1 - Push",
      "exerciseName": "Bench press",
      "sets": 4,
      "reps": "8-12",
      "restSeconds": 90,
      "notes": "Keep the shoulder blades back"
    },
    {
      "dayLabel": "Day 2 - Pull",
      "exerciseName": "Barbell row",
      "sets": 4,
      "reps": "10"
    }
  ]
}
```

**Success response:** `201 Created`

```json
{
  "templateId": "7088d122-9bef-4c5f-a4f0-879762677a57",
  "kind": "WORKOUT",
  "title": "Push Pull Legs",
  "description": "Three day split",
  "itemCount": 2,
  "createdBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair"
  },
  "createdAt": "2026-12-13T16:17:42.929Z",
  "updatedAt": "2026-12-13T16:17:42.929Z",
  "exercises": [
    {
      "dayLabel": "Day 1 - Push",
      "exerciseName": "Bench press",
      "sets": 4,
      "reps": "8-12",
      "restSeconds": 90,
      "notes": "Keep the shoulder blades back"
    },
    {
      "dayLabel": "Day 2 - Pull",
      "exerciseName": "Barbell row",
      "sets": 4,
      "reps": "10",
      "restSeconds": null,
      "notes": null
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `templateId` | string, UUID | Template id |
| `kind` | string: WORKOUT or DIET | Kind |
| `title` | string | Title |
| `description` | string, or null | Description |
| `itemCount` | integer | Number of exercises or meals |
| `createdBy` | object | Who wrote it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
| `exercises` | array of objects | Exercises in order |
| `exercises[].dayLabel` | string | Day label; `Day 1` when not sent |
| `exercises[].exerciseName` | string | Exercise |
| `exercises[].sets` | integer | Sets |
| `exercises[].reps` | string | A number like `10` or a range like `8-12` |
| `exercises[].restSeconds` | integer, or null | Rest between sets |
| `exercises[].notes` | string, or null | Notes |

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
| 409 Conflict | `TEMPLATE_LIMIT_REACHED` | The gym already has 200 templates of this kind |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "title", "message": "Title must be at least 3 characters"}, {"field": "exercises.0.sets", "message": "Sets must be at least 1"}, {"field": "exercises.0.reps", "message": "In a range like 8-12, the first number cannot be larger than the second"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates", "timestamp": "2026-12-13T16:17:42.958Z", "requestId": "df27496e-bc74-4e1d-a701-790b15920f53"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.267Z", "requestId": "7e92e0a9-0ff4-4626-bff2-c1f5319c0c97"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.269Z", "requestId": "f2f4313d-f3d9-4191-9f69-c78c7f9b342e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.271Z", "requestId": "11d9d69e-43d0-4fbd-a458-7ee4c18fa284"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.274Z", "requestId": "fa1f7fa4-7116-42a9-968e-386eb6bfa8d8"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.277Z", "requestId": "1958785d-0169-421c-8f5d-738644118c95"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.281Z", "requestId": "7521e75d-b14f-4f51-8d39-20b984a7de73"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.284Z", "requestId": "0a194f9e-cfc3-4aca-a774-d2867c528cb6"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates", "timestamp": "2026-12-13T16:17:48.189Z", "requestId": "d7930f9a-0165-4b64-ba19-234d12233ccd"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/workout-templates", "timestamp": "2026-12-13T16:17:48.231Z", "requestId": "ae32dbb1-2efa-4a83-bbdd-9e4d0775820c"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/workout-templates", "timestamp": "2026-12-13T16:17:48.237Z", "requestId": "49b8938a-8e71-40da-b41e-d12451b327b2"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates", "timestamp": "2026-12-13T16:17:48.183Z", "requestId": "f8048ea9-4cbe-44cb-a3f1-d0dfdf1f3bd2"}
{"statusCode": 409, "error": "Conflict", "code": "TEMPLATE_LIMIT_REACHED", "message": "This gym already has 200 templates of this kind. Delete one first.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates", "timestamp": "2026-12-13T16:17:43.289Z", "requestId": "ae2f9cdf-d8bd-4245-8fd5-0c10bce7bad4"}
```

## GET /gyms/{gymId}/workout-templates: List workout templates

- **Method and path:** `GET /api/v1/gyms/{gymId}/workout-templates`
- **Access:** Owner, or an active trainer of the gym.
- **What it does:** All workout templates of the gym, last changed first, without their exercises. Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates?limit=1 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "templateId": "c2ae9bf3-b139-4730-8bf3-ae5a333473f6",
      "kind": "WORKOUT",
      "title": "Beginner Full Body",
      "description": null,
      "itemCount": 1,
      "createdBy": {
        "userId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
        "name": "Asha Rao"
      },
      "createdAt": "2026-12-13T16:17:42.970Z",
      "updatedAt": "2026-12-13T16:17:42.970Z"
    }
  ],
  "nextCursor": "c2ae9bf3-b139-4730-8bf3-ae5a333473f6"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].templateId` | string, UUID | Template id |
| `items[].kind` | string: WORKOUT or DIET | Kind |
| `items[].title` | string | Title |
| `items[].description` | string, or null | Description |
| `items[].itemCount` | integer | Number of exercises or meals |
| `items[].createdBy` | object | Who wrote it |
| `items[].createdBy.userId` | string, UUID | User id |
| `items[].createdBy.name` | string, or null | User name |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | Created |
| `items[].updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "cursor", "message": "Invalid cursor"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates", "timestamp": "2026-12-13T16:17:43.121Z", "requestId": "a1fab9cd-fbf0-402f-af0b-5f0a57092b88"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.286Z", "requestId": "89361607-38c0-4ee3-8f53-b362db3383b2"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.287Z", "requestId": "d8a703ba-57b9-4b80-9881-854fc6bb200e"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.289Z", "requestId": "41bbf862-28e5-495e-bb6a-730c3e416639"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.292Z", "requestId": "f8e33ce2-afba-408a-abf2-e7ff7bdf1241"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.295Z", "requestId": "00f3d609-3bc0-422f-9dae-8a0ea1cea832"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.299Z", "requestId": "be00664e-51a4-4939-b7de-3a907b9fddfe"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates", "timestamp": "2026-12-13T16:17:36.302Z", "requestId": "aaa17546-43cf-42b2-bc1e-9fdd02e934b3"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates", "timestamp": "2026-12-13T16:17:48.251Z", "requestId": "f031ade2-0f18-43b1-8998-52fa294794ec"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates", "timestamp": "2026-12-13T16:17:48.243Z", "requestId": "831d7b27-1dbe-4ad5-9412-f98a08becd1a"}
```

## GET /gyms/{gymId}/workout-templates/{templateId}: One workout template

- **Method and path:** `GET /api/v1/gyms/{gymId}/workout-templates/{templateId}`
- **Access:** Owner, or an active trainer of the gym.
- **What it does:** With every exercise. Works in read-only and suspended gyms.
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
| `templateId` | string, UUID | Yes | Template id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/7088d122-9bef-4c5f-a4f0-879762677a57 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "templateId": "7088d122-9bef-4c5f-a4f0-879762677a57",
  "kind": "WORKOUT",
  "title": "Push Pull Legs",
  "description": "Three day split",
  "itemCount": 2,
  "createdBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair"
  },
  "createdAt": "2026-12-13T16:17:42.929Z",
  "updatedAt": "2026-12-13T16:17:42.929Z",
  "exercises": [
    {
      "dayLabel": "Day 1 - Push",
      "exerciseName": "Bench press",
      "sets": 4,
      "reps": "8-12",
      "restSeconds": 90,
      "notes": "Keep the shoulder blades back"
    },
    {
      "dayLabel": "Day 2 - Pull",
      "exerciseName": "Barbell row",
      "sets": 4,
      "reps": "10",
      "restSeconds": null,
      "notes": null
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `templateId` | string, UUID | Template id |
| `kind` | string: WORKOUT or DIET | Kind |
| `title` | string | Title |
| `description` | string, or null | Description |
| `itemCount` | integer | Number of exercises or meals |
| `createdBy` | object | Who wrote it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
| `exercises` | array of objects | Exercises in order |
| `exercises[].dayLabel` | string | Day label; `Day 1` when not sent |
| `exercises[].exerciseName` | string | Exercise |
| `exercises[].sets` | integer | Sets |
| `exercises[].reps` | string | A number like `10` or a range like `8-12` |
| `exercises[].restSeconds` | integer, or null | Rest between sets |
| `exercises[].notes` | string, or null | Notes |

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
| 404 Not Found | `TEMPLATE_NOT_FOUND` | No template of this kind with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.304Z", "requestId": "1b5af9f5-f951-4f6c-b1e8-fb4dc23b2ad3"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.306Z", "requestId": "9ca8a1de-77e8-4760-a181-514ff50509a6"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.308Z", "requestId": "7d1a4cc8-e6c8-4c26-8f71-34b59d1abc0c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.311Z", "requestId": "ea7d15d9-41a2-4e9a-8611-22ca6cbea97c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.314Z", "requestId": "fe894617-d126-412d-81a2-e2fda5471e02"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.318Z", "requestId": "7d2c4418-20f4-4f49-87f5-1139809a6df8"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.321Z", "requestId": "3d1acc03-143a-44e8-81dd-7b28532f8737"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.299Z", "requestId": "42f1e094-5349-4ecd-b81a-3ab578a1d527"}
{"statusCode": 404, "error": "Not Found", "code": "TEMPLATE_NOT_FOUND", "message": "Template not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.138Z", "requestId": "c76395ec-d4ad-476d-ab96-7c22fb681d7e"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.291Z", "requestId": "149a24d7-3dbf-4d0a-a50f-0975faa278bb"}
```

## PUT /gyms/{gymId}/workout-templates/{templateId}: Replace a workout template

- **Method and path:** `PUT /api/v1/gyms/{gymId}/workout-templates/{templateId}`
- **Access:** The trainer who created it, or the owner.
- **What it does:** Replaces everything, including all exercises. A field left out is cleared. Plans already sent do not change. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Updates the template and replaces its exercises.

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
| `templateId` | string, UUID | Yes | Template id |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `title` | string | Yes | none | 3 to 80 characters; one line |
| `description` | string | No | null | At most 1000 characters; line breaks allowed |
| `exercises` | array of objects | Yes | none | 1 to 100 exercises, kept in this order |
| `exercises[].dayLabel` | string | No | `Day 1` | 1 to 30 characters; one line |
| `exercises[].exerciseName` | string | Yes | none | 1 to 80 characters; one line |
| `exercises[].sets` | integer | Yes | none | 1 to 20 |
| `exercises[].reps` | string | Yes | none | `10` or a range like `8-12`; up to 3 digits each; the first may not be larger |
| `exercises[].restSeconds` | integer | No | null | 0 to 600 |
| `exercises[].notes` | string | No | null | At most 300 characters; line breaks allowed |

Unknown fields are ignored.

**Example request**

```http
PUT /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/7088d122-9bef-4c5f-a4f0-879762677a57 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Push Pull Legs v2",
  "description": "Three day split",
  "exercises": [
    {
      "dayLabel": "Day 1 - Push",
      "exerciseName": "Bench press",
      "sets": 4,
      "reps": "8-12",
      "restSeconds": 90,
      "notes": "Keep the shoulder blades back"
    },
    {
      "dayLabel": "Day 2 - Pull",
      "exerciseName": "Barbell row",
      "sets": 4,
      "reps": "10"
    }
  ]
}
```

**Success response:** `200 OK`

```json
{
  "templateId": "7088d122-9bef-4c5f-a4f0-879762677a57",
  "kind": "WORKOUT",
  "title": "Push Pull Legs v2",
  "description": "Three day split",
  "itemCount": 2,
  "createdBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair"
  },
  "createdAt": "2026-12-13T16:17:42.929Z",
  "updatedAt": "2026-12-13T16:17:43.149Z",
  "exercises": [
    {
      "dayLabel": "Day 1 - Push",
      "exerciseName": "Bench press",
      "sets": 4,
      "reps": "8-12",
      "restSeconds": 90,
      "notes": "Keep the shoulder blades back"
    },
    {
      "dayLabel": "Day 2 - Pull",
      "exerciseName": "Barbell row",
      "sets": 4,
      "reps": "10",
      "restSeconds": null,
      "notes": null
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `templateId` | string, UUID | Template id |
| `kind` | string: WORKOUT or DIET | Kind |
| `title` | string | Title |
| `description` | string, or null | Description |
| `itemCount` | integer | Number of exercises or meals |
| `createdBy` | object | Who wrote it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
| `exercises` | array of objects | Exercises in order |
| `exercises[].dayLabel` | string | Day label; `Day 1` when not sent |
| `exercises[].exerciseName` | string | Exercise |
| `exercises[].sets` | integer | Sets |
| `exercises[].reps` | string | A number like `10` or a range like `8-12` |
| `exercises[].restSeconds` | integer, or null | Rest between sets |
| `exercises[].notes` | string, or null | Notes |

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
| 403 Forbidden | `TEMPLATE_NOT_EDITABLE` | A trainer changing someone else's template |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `TEMPLATE_NOT_FOUND` | No template of this kind with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "title", "message": "Title must be at least 3 characters"}, {"field": "exercises", "message": "Invalid input: expected array, received undefined"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/7088d122-9bef-4c5f-a4f0-879762677a57", "timestamp": "2026-12-13T16:17:43.158Z", "requestId": "9bf33673-7d75-4003-9ead-bdc6a50a84ea"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.322Z", "requestId": "c00fea70-5fb7-4e34-8690-fee7c76a1096"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.323Z", "requestId": "0864cc4f-26c6-459f-a8bd-1c75e377a028"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.325Z", "requestId": "81be0e0d-2482-4280-9607-e02a7e249b9f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.328Z", "requestId": "a7c997ca-bcc9-46aa-916f-b3ff8fb8172f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.331Z", "requestId": "ec039bbd-bd27-49b0-8239-1e4aed16d3e1"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.335Z", "requestId": "a084ef63-93f0-472b-9755-130fe1e30333"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.338Z", "requestId": "4216bff5-8591-4671-a85f-de9bc7f31675"}
{"statusCode": 403, "error": "Forbidden", "code": "TEMPLATE_NOT_EDITABLE", "message": "Only the trainer who created this template, or the gym owner, can change or delete it.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/c2ae9bf3-b139-4730-8bf3-ae5a333473f6", "timestamp": "2026-12-13T16:17:43.175Z", "requestId": "54863252-7b54-40ff-8360-f4b3b81a3c0c"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.343Z", "requestId": "0901e861-df92-42fc-b3a6-1cd63eba8067"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.364Z", "requestId": "8ce71aa9-9f0e-44b2-a5fa-e0e384949867"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.369Z", "requestId": "b4d76578-2e06-4dbe-b0e7-bf2fd17e0e0f"}
{"statusCode": 404, "error": "Not Found", "code": "TEMPLATE_NOT_FOUND", "message": "Template not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.166Z", "requestId": "176371d2-96b6-455c-b926-9b0210de3b7c"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.337Z", "requestId": "0b90ee5c-12cc-4a53-b499-6ef0f8795d13"}
```

## DELETE /gyms/{gymId}/workout-templates/{templateId}: Delete a workout template

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/workout-templates/{templateId}`
- **Access:** The trainer who created it, or the owner.
- **What it does:** Plans already sent do not change. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Deletes the template and its exercises.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `templateId` | string, UUID | Yes | Template id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/c2ae9bf3-b139-4730-8bf3-ae5a333473f6 HTTP/1.1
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
| 403 Forbidden | `TEMPLATE_NOT_EDITABLE` | A trainer deleting someone else's template |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `TEMPLATE_NOT_FOUND` | No template of this kind with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.339Z", "requestId": "89b7f7d0-cbe2-48ca-b0d2-4b857184fef4"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.340Z", "requestId": "a0021eea-5d78-4bc1-b121-df8158e19049"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.343Z", "requestId": "89dab112-9373-49f6-a45e-7a7757a7f0f6"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.346Z", "requestId": "78d034a8-0bb2-4122-9473-7b2e7b3df3af"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.349Z", "requestId": "1313c540-8e3c-4d4a-8bfd-1bd163b578ca"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.353Z", "requestId": "7a015aeb-d375-46fa-9d06-19311a1eda95"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/workout-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.357Z", "requestId": "018fa23a-0986-4853-936a-3ad628feb7f4"}
{"statusCode": 403, "error": "Forbidden", "code": "TEMPLATE_NOT_EDITABLE", "message": "Only the trainer who created this template, or the gym owner, can change or delete it.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/c2ae9bf3-b139-4730-8bf3-ae5a333473f6", "timestamp": "2026-12-13T16:17:43.183Z", "requestId": "928adc6c-3284-4a4c-903b-b4a86d921702"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.379Z", "requestId": "cb36da7a-9e8e-4e87-9bbd-9e8829940d8d"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.397Z", "requestId": "cd161e81-5c8d-4fd9-89e8-54729422adda"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.402Z", "requestId": "c10d3a63-bd35-4f01-b1ab-4588bfc6f72c"}
{"statusCode": 404, "error": "Not Found", "code": "TEMPLATE_NOT_FOUND", "message": "Template not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.191Z", "requestId": "eff414b9-6ae7-4ebc-80ab-acd8902c2fd3"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/workout-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.374Z", "requestId": "78f3a3b8-019b-4c22-af88-3fdbbe771926"}
```

## POST /gyms/{gymId}/diet-templates: Create a diet template

- **Method and path:** `POST /api/v1/gyms/{gymId}/diet-templates`
- **Access:** Owner, or an active trainer of the gym.
- **What it does:** A template is shared by the staff of the gym. A gym can have 200 diet templates. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Creates the template and its meals. Templates are not written to the audit log.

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
| `description` | string | No | null | At most 1000 characters; line breaks allowed |
| `targetCalories` | integer | No | null | 0 to 10000 |
| `meals` | array of objects | Yes | none | 1 to 50 meals, kept in this order |
| `meals[].dayLabel` | string | No | null | At most 30 characters; one line |
| `meals[].mealName` | string | Yes | none | 1 to 40 characters; one line |
| `meals[].timeOfDay` | string | No | null | At most 20 characters; free text |
| `meals[].description` | string | Yes | none | 1 to 500 characters; line breaks allowed |
| `meals[].calories` | integer | No | null | 0 to 10000 |
| `meals[].proteinG` | number | No | null | 0 to 1000, at most 1 decimal |
| `meals[].carbsG` | number | No | null | 0 to 1000, at most 1 decimal |
| `meals[].fatG` | number | No | null | 0 to 1000, at most 1 decimal |

Unknown fields are ignored.

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Lean Bulk 2600",
  "description": "High protein vegetarian",
  "targetCalories": 2600,
  "meals": [
    {
      "dayLabel": "Every day",
      "mealName": "Breakfast",
      "timeOfDay": "08:00",
      "description": "Oats 80 g, milk 250 ml, banana 1",
      "calories": 520,
      "proteinG": 22.5,
      "carbsG": 78,
      "fatG": 11.2
    },
    {
      "mealName": "Lunch",
      "description": "Dal 1 bowl, rice 150 g, curd 100 g"
    }
  ]
}
```

**Success response:** `201 Created`

```json
{
  "templateId": "cfd8bd26-2371-49c0-a73f-dd15adf393ed",
  "kind": "DIET",
  "title": "Lean Bulk 2600",
  "description": "High protein vegetarian",
  "itemCount": 2,
  "createdBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair"
  },
  "createdAt": "2026-12-13T16:17:42.948Z",
  "updatedAt": "2026-12-13T16:17:42.948Z",
  "targetCalories": 2600,
  "meals": [
    {
      "dayLabel": "Every day",
      "mealName": "Breakfast",
      "timeOfDay": "08:00",
      "description": "Oats 80 g, milk 250 ml, banana 1",
      "calories": 520,
      "proteinG": 22.5,
      "carbsG": 78,
      "fatG": 11.2
    },
    {
      "dayLabel": null,
      "mealName": "Lunch",
      "timeOfDay": null,
      "description": "Dal 1 bowl, rice 150 g, curd 100 g",
      "calories": null,
      "proteinG": null,
      "carbsG": null,
      "fatG": null
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `templateId` | string, UUID | Template id |
| `kind` | string: WORKOUT or DIET | Kind |
| `title` | string | Title |
| `description` | string, or null | Description |
| `itemCount` | integer | Number of exercises or meals |
| `createdBy` | object | Who wrote it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
| `targetCalories` | integer, or null | Daily target in kcal |
| `meals` | array of objects | Meals in order |
| `meals[].dayLabel` | string, or null | Day label |
| `meals[].mealName` | string | Meal |
| `meals[].timeOfDay` | string, or null | Free text, for example `08:00` |
| `meals[].description` | string | What to eat |
| `meals[].calories` | integer, or null | kcal |
| `meals[].proteinG` | number, or null | Protein in grams |
| `meals[].carbsG` | number, or null | Carbohydrates in grams |
| `meals[].fatG` | number, or null | Fat in grams |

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
| 409 Conflict | `TEMPLATE_LIMIT_REACHED` | The gym already has 200 templates of this kind |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "meals", "message": "Add at least one meal"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates", "timestamp": "2026-12-13T16:17:42.962Z", "requestId": "8b49a5e6-8c0f-4990-813a-40d0461a9d3f"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.358Z", "requestId": "3abcf4f0-9266-4f70-b61a-03547d0ba207"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.360Z", "requestId": "2c464a77-7bb1-41fe-85bb-552a8ddf7986"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.362Z", "requestId": "dcc30cb6-853d-459a-baf4-a9a6a9e44107"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.365Z", "requestId": "71fdebf0-934a-4f72-afc2-201d20a3f266"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.368Z", "requestId": "09f22f85-5ede-4610-9792-c65d9b02a972"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.372Z", "requestId": "5a8fbaf4-2b90-4fbf-be2b-7be5b66014c8"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.375Z", "requestId": "1bcf7806-bf51-4953-9e5d-b18db5a139b4"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates", "timestamp": "2026-12-13T16:17:48.412Z", "requestId": "44197acd-188d-4a2b-83bc-1a40a2882dfe"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/diet-templates", "timestamp": "2026-12-13T16:17:48.445Z", "requestId": "efe20a75-0e88-4e23-8ea9-1816516b14eb"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/diet-templates", "timestamp": "2026-12-13T16:17:48.451Z", "requestId": "16cf4e72-7d55-4b4a-a7b7-d54af44f000d"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates", "timestamp": "2026-12-13T16:17:48.406Z", "requestId": "f79b497c-0a2f-49c6-af39-ce543b849de6"}
{"statusCode": 409, "error": "Conflict", "code": "TEMPLATE_LIMIT_REACHED", "message": "This gym already has 200 templates of this kind. Delete one first.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates", "timestamp": "2026-12-13T16:17:43.568Z", "requestId": "34af39b9-f323-43a0-af8d-71c2bc086277"}
```

## GET /gyms/{gymId}/diet-templates: List diet templates

- **Method and path:** `GET /api/v1/gyms/{gymId}/diet-templates`
- **Access:** Owner, or an active trainer of the gym.
- **What it does:** All diet templates of the gym, last changed first, without their meals. Works in read-only and suspended gyms.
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
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates?limit=1 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "templateId": "92c97e5c-f72a-4a8d-bb9e-7d5f7ed92db3",
      "kind": "DIET",
      "title": "Maintenance 2000",
      "description": null,
      "itemCount": 1,
      "createdBy": {
        "userId": "4d8041dd-c9bf-4864-bef6-f5bd02c0315e",
        "name": "Asha Rao"
      },
      "createdAt": "2026-12-13T16:17:42.982Z",
      "updatedAt": "2026-12-13T16:17:42.982Z"
    }
  ],
  "nextCursor": "92c97e5c-f72a-4a8d-bb9e-7d5f7ed92db3"
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `items` | array of objects | The page |
| `items[].templateId` | string, UUID | Template id |
| `items[].kind` | string: WORKOUT or DIET | Kind |
| `items[].title` | string | Title |
| `items[].description` | string, or null | Description |
| `items[].itemCount` | integer | Number of exercises or meals |
| `items[].createdBy` | object | Who wrote it |
| `items[].createdBy.userId` | string, UUID | User id |
| `items[].createdBy.name` | string, or null | User name |
| `items[].createdAt` | string, ISO 8601 date-time in UTC | Created |
| `items[].updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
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
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "cursor", "message": "Invalid cursor"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates", "timestamp": "2026-12-13T16:17:43.377Z", "requestId": "be22f18b-8575-412f-93c5-07bed087885a"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.376Z", "requestId": "737409ac-759c-4849-a892-2c5278d33f36"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.377Z", "requestId": "4a03221c-98c4-4a06-8262-36d79cb94b88"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.379Z", "requestId": "aa6b475f-6d11-4c05-b8ce-5e7eb30a032c"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.382Z", "requestId": "f83e1ca0-6bc9-4f95-a134-6f722effc443"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.385Z", "requestId": "3f65964c-7cca-4763-bdba-d4904f3e36d6"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.389Z", "requestId": "556ffaab-2d7b-4d89-8694-c07e81448025"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates", "timestamp": "2026-12-13T16:17:36.392Z", "requestId": "8c130681-35eb-4151-b665-49e73edc03bb"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates", "timestamp": "2026-12-13T16:17:48.461Z", "requestId": "2b7bf54e-3bd0-4680-905f-3687fcbdd99d"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates", "timestamp": "2026-12-13T16:17:48.456Z", "requestId": "9110ec46-3683-4856-835d-2bb99dccd731"}
```

## GET /gyms/{gymId}/diet-templates/{templateId}: One diet template

- **Method and path:** `GET /api/v1/gyms/{gymId}/diet-templates/{templateId}`
- **Access:** Owner, or an active trainer of the gym.
- **What it does:** With every meal. Works in read-only and suspended gyms.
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
| `templateId` | string, UUID | Yes | Template id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/cfd8bd26-2371-49c0-a73f-dd15adf393ed HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "templateId": "cfd8bd26-2371-49c0-a73f-dd15adf393ed",
  "kind": "DIET",
  "title": "Lean Bulk 2600",
  "description": "High protein vegetarian",
  "itemCount": 2,
  "createdBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair"
  },
  "createdAt": "2026-12-13T16:17:42.948Z",
  "updatedAt": "2026-12-13T16:17:42.948Z",
  "targetCalories": 2600,
  "meals": [
    {
      "dayLabel": "Every day",
      "mealName": "Breakfast",
      "timeOfDay": "08:00",
      "description": "Oats 80 g, milk 250 ml, banana 1",
      "calories": 520,
      "proteinG": 22.5,
      "carbsG": 78,
      "fatG": 11.2
    },
    {
      "dayLabel": null,
      "mealName": "Lunch",
      "timeOfDay": null,
      "description": "Dal 1 bowl, rice 150 g, curd 100 g",
      "calories": null,
      "proteinG": null,
      "carbsG": null,
      "fatG": null
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `templateId` | string, UUID | Template id |
| `kind` | string: WORKOUT or DIET | Kind |
| `title` | string | Title |
| `description` | string, or null | Description |
| `itemCount` | integer | Number of exercises or meals |
| `createdBy` | object | Who wrote it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
| `targetCalories` | integer, or null | Daily target in kcal |
| `meals` | array of objects | Meals in order |
| `meals[].dayLabel` | string, or null | Day label |
| `meals[].mealName` | string | Meal |
| `meals[].timeOfDay` | string, or null | Free text, for example `08:00` |
| `meals[].description` | string | What to eat |
| `meals[].calories` | integer, or null | kcal |
| `meals[].proteinG` | number, or null | Protein in grams |
| `meals[].carbsG` | number, or null | Carbohydrates in grams |
| `meals[].fatG` | number, or null | Fat in grams |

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
| 404 Not Found | `TEMPLATE_NOT_FOUND` | No template of this kind with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.394Z", "requestId": "40aa01a2-cf12-4a9a-bb13-1c1c20bd945b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.395Z", "requestId": "0c5da838-5bd8-465a-843d-c81d5d164cc2"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.397Z", "requestId": "94deb441-df22-4294-93e6-638902133e6f"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.400Z", "requestId": "abc324e9-0fd0-42e3-99b2-0a996d5feccd"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.403Z", "requestId": "9baf4df9-764b-4d53-8a97-f4b6f8dc0c2f"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.407Z", "requestId": "1db61e33-373a-4691-b87a-3211f54eb257"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.410Z", "requestId": "cc5fba6b-0cff-4d1b-acf4-d66b67bd71e9"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.500Z", "requestId": "ef58168b-cd2d-4d78-acc3-c60f0ef3b970"}
{"statusCode": 404, "error": "Not Found", "code": "TEMPLATE_NOT_FOUND", "message": "Template not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.394Z", "requestId": "806eeba4-672d-488e-a647-2b4ae1ff7756"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.494Z", "requestId": "71fc5b5b-2cdf-4ed4-9969-70b0b804e952"}
```

## PUT /gyms/{gymId}/diet-templates/{templateId}: Replace a diet template

- **Method and path:** `PUT /api/v1/gyms/{gymId}/diet-templates/{templateId}`
- **Access:** The trainer who created it, or the owner.
- **What it does:** Replaces everything, including all meals. A field left out is cleared. Plans already sent do not change. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Updates the template and replaces its meals.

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
| `templateId` | string, UUID | Yes | Template id |

**Query parameters**: none

**Request body**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `title` | string | Yes | none | 3 to 80 characters; one line |
| `description` | string | No | null | At most 1000 characters; line breaks allowed |
| `targetCalories` | integer | No | null | 0 to 10000 |
| `meals` | array of objects | Yes | none | 1 to 50 meals, kept in this order |
| `meals[].dayLabel` | string | No | null | At most 30 characters; one line |
| `meals[].mealName` | string | Yes | none | 1 to 40 characters; one line |
| `meals[].timeOfDay` | string | No | null | At most 20 characters; free text |
| `meals[].description` | string | Yes | none | 1 to 500 characters; line breaks allowed |
| `meals[].calories` | integer | No | null | 0 to 10000 |
| `meals[].proteinG` | number | No | null | 0 to 1000, at most 1 decimal |
| `meals[].carbsG` | number | No | null | 0 to 1000, at most 1 decimal |
| `meals[].fatG` | number | No | null | 0 to 1000, at most 1 decimal |

Unknown fields are ignored.

**Example request**

```http
PUT /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/cfd8bd26-2371-49c0-a73f-dd15adf393ed HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Lean Bulk 2600 v2",
  "description": "High protein vegetarian",
  "targetCalories": 2600,
  "meals": [
    {
      "dayLabel": "Every day",
      "mealName": "Breakfast",
      "timeOfDay": "08:00",
      "description": "Oats 80 g, milk 250 ml, banana 1",
      "calories": 520,
      "proteinG": 22.5,
      "carbsG": 78,
      "fatG": 11.2
    },
    {
      "mealName": "Lunch",
      "description": "Dal 1 bowl, rice 150 g, curd 100 g"
    }
  ]
}
```

**Success response:** `200 OK`

```json
{
  "templateId": "cfd8bd26-2371-49c0-a73f-dd15adf393ed",
  "kind": "DIET",
  "title": "Lean Bulk 2600 v2",
  "description": "High protein vegetarian",
  "itemCount": 2,
  "createdBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair"
  },
  "createdAt": "2026-12-13T16:17:42.948Z",
  "updatedAt": "2026-12-13T16:17:43.406Z",
  "targetCalories": 2600,
  "meals": [
    {
      "dayLabel": "Every day",
      "mealName": "Breakfast",
      "timeOfDay": "08:00",
      "description": "Oats 80 g, milk 250 ml, banana 1",
      "calories": 520,
      "proteinG": 22.5,
      "carbsG": 78,
      "fatG": 11.2
    },
    {
      "dayLabel": null,
      "mealName": "Lunch",
      "timeOfDay": null,
      "description": "Dal 1 bowl, rice 150 g, curd 100 g",
      "calories": null,
      "proteinG": null,
      "carbsG": null,
      "fatG": null
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `templateId` | string, UUID | Template id |
| `kind` | string: WORKOUT or DIET | Kind |
| `title` | string | Title |
| `description` | string, or null | Description |
| `itemCount` | integer | Number of exercises or meals |
| `createdBy` | object | Who wrote it |
| `createdBy.userId` | string, UUID | User id |
| `createdBy.name` | string, or null | User name |
| `createdAt` | string, ISO 8601 date-time in UTC | Created |
| `updatedAt` | string, ISO 8601 date-time in UTC | Last changed |
| `targetCalories` | integer, or null | Daily target in kcal |
| `meals` | array of objects | Meals in order |
| `meals[].dayLabel` | string, or null | Day label |
| `meals[].mealName` | string | Meal |
| `meals[].timeOfDay` | string, or null | Free text, for example `08:00` |
| `meals[].description` | string | What to eat |
| `meals[].calories` | integer, or null | kcal |
| `meals[].proteinG` | number, or null | Protein in grams |
| `meals[].carbsG` | number, or null | Carbohydrates in grams |
| `meals[].fatG` | number, or null | Fat in grams |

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
| 403 Forbidden | `TEMPLATE_NOT_EDITABLE` | A trainer changing someone else's template |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `TEMPLATE_NOT_FOUND` | No template of this kind with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "title", "message": "Title must be at least 3 characters"}, {"field": "meals", "message": "Invalid input: expected array, received undefined"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/cfd8bd26-2371-49c0-a73f-dd15adf393ed", "timestamp": "2026-12-13T16:17:43.416Z", "requestId": "43730c7e-d01d-4708-9a4a-6511cd99a9eb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.412Z", "requestId": "de81f263-81e3-43fd-859e-a1d7bce09f62"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.413Z", "requestId": "0c87ebb0-88f0-4330-b070-cbc8eeaec346"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.415Z", "requestId": "b8a848e6-7159-42d5-b5f0-baa560fbc49e"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.418Z", "requestId": "cea12e79-9d99-4782-9496-ac640d8f8a32"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.421Z", "requestId": "8ba5b889-afeb-46f3-af13-d74e7ba1fdd2"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.425Z", "requestId": "0534415d-5008-467b-bc8c-7f4f4dad48ff"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.428Z", "requestId": "a3d71e44-f364-4a9d-ab11-3d846fee5805"}
{"statusCode": 403, "error": "Forbidden", "code": "TEMPLATE_NOT_EDITABLE", "message": "Only the trainer who created this template, or the gym owner, can change or delete it.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/92c97e5c-f72a-4a8d-bb9e-7d5f7ed92db3", "timestamp": "2026-12-13T16:17:43.437Z", "requestId": "002829ee-a119-4780-b44d-0c335783b40a"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.537Z", "requestId": "69025c37-9f8c-4326-8ce8-3edc07002a87"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.556Z", "requestId": "9e331f0d-a92e-4d9e-b27f-e3378ac2f225"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.562Z", "requestId": "15ca7d4c-ebb3-4ab5-b92f-1fdef17bfd76"}
{"statusCode": 404, "error": "Not Found", "code": "TEMPLATE_NOT_FOUND", "message": "Template not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.426Z", "requestId": "dcbbc3ee-436e-417b-904f-65affee17396"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.532Z", "requestId": "4cab0202-0528-4ada-a7dd-86d5dea2a8af"}
```

## DELETE /gyms/{gymId}/diet-templates/{templateId}: Delete a diet template

- **Method and path:** `DELETE /api/v1/gyms/{gymId}/diet-templates/{templateId}`
- **Access:** The trainer who created it, or the owner.
- **What it does:** Plans already sent do not change. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Deletes the template and its meals.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `templateId` | string, UUID | Yes | Template id |

**Query parameters**: none

**Request body**: none

**Example request**

```http
DELETE /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/92c97e5c-f72a-4a8d-bb9e-7d5f7ed92db3 HTTP/1.1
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
| 403 Forbidden | `TEMPLATE_NOT_EDITABLE` | A trainer deleting someone else's template |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `TEMPLATE_NOT_FOUND` | No template of this kind with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.429Z", "requestId": "5966c0db-505d-4b92-948c-fa1495aae0da"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.430Z", "requestId": "7fed2e24-0c54-42d5-b702-111357f2a14b"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.432Z", "requestId": "43bffe6c-3fd0-4c9a-a610-ecbf6832a102"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.435Z", "requestId": "758e17d0-f7eb-4cf3-a12d-8d8119414970"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.439Z", "requestId": "423a548d-741b-44cc-9cb9-47e996d0b871"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.442Z", "requestId": "bcfee241-c662-42a2-9dde-566c2f349dab"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/diet-templates/d9428888-122b-11e1-b85c-61cd3cbb3210", "timestamp": "2026-12-13T16:17:36.446Z", "requestId": "facb4a55-1148-4f67-bd5a-4500049a8f61"}
{"statusCode": 403, "error": "Forbidden", "code": "TEMPLATE_NOT_EDITABLE", "message": "Only the trainer who created this template, or the gym owner, can change or delete it.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/92c97e5c-f72a-4a8d-bb9e-7d5f7ed92db3", "timestamp": "2026-12-13T16:17:43.449Z", "requestId": "3893fd88-f9bc-4876-97c4-be4e76bc0a21"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.573Z", "requestId": "780c6395-4c53-4529-aaa1-3ca57e2a02ad"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.592Z", "requestId": "b885c489-b9e2-413e-ba41-fe73441103da"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.597Z", "requestId": "30048713-3cd5-4485-889d-81336146e3a5"}
{"statusCode": 404, "error": "Not Found", "code": "TEMPLATE_NOT_FOUND", "message": "Template not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.457Z", "requestId": "1a128977-5faa-4313-9268-0cbb2cde51dd"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/diet-templates/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:48.567Z", "requestId": "8ead6aee-9269-4c7d-9025-c5cbe16e7b07"}
```

## POST /gyms/{gymId}/members/{memberId}/plans: Send plans to a member

- **Method and path:** `POST /api/v1/gyms/{gymId}/members/{memberId}/plans`
- **Access:** Owner for any active member; a trainer only for members assigned to them.
- **What it does:** Sends a workout template, a diet template, or both. Each is copied, so later changes to the template never reach the member. The member's earlier active plan of the same kind is archived. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** In one transaction: copies the templates, archives earlier plans, creates the assignments and writes `plan.sent`. Then sends the member one NEW_PLAN notification.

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
| `workoutTemplateId` | string, UUID | No | none | A workout template of this gym. At least one of the two template ids is required |
| `dietTemplateId` | string, UUID | No | none | A diet template of this gym |
| `note` | string | No | null | At most 1000 characters; line breaks allowed |
| `startDate` | string, YYYY-MM-DD | No | null | A real date |
| `endDate` | string, YYYY-MM-DD | No | null | Not before startDate |

Unknown fields are ignored.

**Example request (Both kinds at once)**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/plans HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "workoutTemplateId": "7088d122-9bef-4c5f-a4f0-879762677a57",
  "dietTemplateId": "cfd8bd26-2371-49c0-a73f-dd15adf393ed",
  "note": "Start light in the first week",
  "startDate": "2026-12-13",
  "endDate": "2027-01-12"
}
```

**Success response (Both kinds at once):** `201 Created`

```json
{
  "assignments": [
    {
      "assignmentId": "7d41fd00-9b9f-4db5-9d3c-f745df728164",
      "kind": "WORKOUT",
      "planId": "44e10345-1de5-49f7-ad59-5303b94a5534",
      "title": "Push Pull Legs v2",
      "status": "ACTIVE",
      "note": "Start light in the first week",
      "startDate": "2026-12-13",
      "endDate": "2027-01-12",
      "sentAt": "2026-12-13T16:17:43.674Z",
      "viewedAt": null,
      "assignedBy": {
        "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
        "name": "Kavya Nair",
        "avatarUrl": null
      }
    },
    {
      "assignmentId": "13594870-b88b-46b8-bc7b-a03ad7de5a05",
      "kind": "DIET",
      "planId": "d5e64689-9aff-47df-a461-bba4178734bc",
      "title": "Lean Bulk 2600 v2",
      "status": "ACTIVE",
      "note": "Start light in the first week",
      "startDate": "2026-12-13",
      "endDate": "2027-01-12",
      "sentAt": "2026-12-13T16:17:43.683Z",
      "viewedAt": null,
      "assignedBy": {
        "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
        "name": "Kavya Nair",
        "avatarUrl": null
      }
    }
  ]
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `assignments` | array of objects | One entry per plan sent, workout first |
| `assignments[].assignmentId` | string, UUID | Id of the sent plan |
| `assignments[].kind` | string: WORKOUT or DIET | Kind |
| `assignments[].planId` | string, UUID | Id of the fixed copy made when it was sent |
| `assignments[].title` | string | Title |
| `assignments[].status` | string: ACTIVE or ARCHIVED | At most one ACTIVE plan of each kind per member |
| `assignments[].note` | string, or null | Note from the sender |
| `assignments[].startDate` | string, YYYY-MM-DD (IST calendar day), or null | Start |
| `assignments[].endDate` | string, YYYY-MM-DD (IST calendar day), or null | End. Nothing is archived automatically on this day |
| `assignments[].sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `assignments[].viewedAt` | string, ISO 8601 date-time in UTC, or null | When the member first opened it |
| `assignments[].assignedBy` | object | Who sent it |
| `assignments[].assignedBy.userId` | string, UUID | User id |
| `assignments[].assignedBy.name` | string, or null | User name |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | No template chosen, endDate before startDate, or another rule is broken |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `MEMBER_NOT_ASSIGNED` | A trainer who is not assigned to this member |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 403 Forbidden | `GYM_READ_ONLY` | The gym subscription is READ_ONLY or its trial has ended |
| 403 Forbidden | `GYM_SUSPENDED` | The gym is suspended |
| 404 Not Found | `TEMPLATE_NOT_FOUND` | A template id is not in this gym (or is of the other kind). Nothing is sent |
| 404 Not Found | `MEMBER_NOT_FOUND` | No member with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `MEMBER_NOT_ACTIVE` | The member is not active |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "workoutTemplateId", "message": "Choose a workout template, a diet template, or both"}, {"field": "endDate", "message": "The end date cannot be before the start date"}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/plans", "timestamp": "2026-12-13T16:17:43.695Z", "requestId": "4ab97dd7-d95f-45b2-99aa-0e859d56978c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.447Z", "requestId": "3a64a838-ae1c-44e8-a8f8-16929974f4b8"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.449Z", "requestId": "304a049c-3574-4ba8-abf1-c4b52414b9b3"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.452Z", "requestId": "312a735d-69e0-4196-9f2a-14b5b216d2df"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.455Z", "requestId": "4c054baa-f1ba-409d-ad64-b7be334852f8"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.459Z", "requestId": "9a9db53c-787d-4beb-9cfd-e8312fc85e5c"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.463Z", "requestId": "83d2fcca-b811-411c-ae33-cd32e040aa0b"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.466Z", "requestId": "930a1e72-6022-4b68-ad89-b55c91061f19"}
{"statusCode": 403, "error": "Forbidden", "code": "MEMBER_NOT_ASSIGNED", "message": "This member is not assigned to you.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/plans", "timestamp": "2026-12-13T16:17:42.997Z", "requestId": "8d93cfc6-a0fc-4e16-92d1-a5d74a327f7e"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/f7c3b6da-1e4c-406a-b9b2-cdc078f6821a/plans", "timestamp": "2026-12-13T16:17:48.608Z", "requestId": "07688dbc-e687-4819-94ea-17a3ef199f28"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/members/65623f58-bab0-46d7-a62b-c27a6673cdf4/plans", "timestamp": "2026-12-13T16:17:48.638Z", "requestId": "47c9062b-b30a-4aee-9030-adfafb939ac2"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/members/d4e9ff84-9960-4e60-88c4-124a4d93ef43/plans", "timestamp": "2026-12-13T16:17:48.644Z", "requestId": "0bf0343d-3135-45ca-a914-53e0ab415c28"}
{"statusCode": 404, "error": "Not Found", "code": "TEMPLATE_NOT_FOUND", "message": "Template not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/plans", "timestamp": "2026-12-13T16:17:43.709Z", "requestId": "37d8a184-e0f3-4bd9-b36c-539247d462c1"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBER_NOT_FOUND", "message": "Member not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/00000000-0000-4000-8000-000000000000/plans", "timestamp": "2026-12-13T16:17:43.715Z", "requestId": "40819aba-35f1-43c8-9467-a50abdbfde88"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/f7c3b6da-1e4c-406a-b9b2-cdc078f6821a/plans", "timestamp": "2026-12-13T16:17:48.602Z", "requestId": "b8e518b9-f70c-49a1-b7d6-b830093cea23"}
{"statusCode": 409, "error": "Conflict", "code": "MEMBER_NOT_ACTIVE", "message": "Plans can only be sent to active members.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/b22f7085-7563-4a60-84ef-70edcfb12194/plans", "timestamp": "2026-12-13T16:17:43.722Z", "requestId": "c90b48f7-3512-4a6e-a92c-4144f4620df8"}
```

## GET /gyms/{gymId}/members/{memberId}/plans: A member's plan history

- **Method and path:** `GET /api/v1/gyms/{gymId}/members/{memberId}/plans`
- **Access:** Owner for any member; a trainer only for members assigned to them.
- **What it does:** Newest first, without the exercises and meals. Works in read-only and suspended gyms.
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

**Query parameters**

| Name | Type | Required | Default | Rules |
|---|---|---|---|---|
| `status` | string | No | both | `ACTIVE` or `ARCHIVED`; any case |
| `kind` | string | No | both | `WORKOUT` or `DIET`; any case |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/plans?kind=WORKOUT&status=ACTIVE&limit=10 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "assignmentId": "7d41fd00-9b9f-4db5-9d3c-f745df728164",
      "kind": "WORKOUT",
      "planId": "44e10345-1de5-49f7-ad59-5303b94a5534",
      "title": "Push Pull Legs v2",
      "status": "ACTIVE",
      "note": "Start light in the first week",
      "startDate": "2026-12-13",
      "endDate": "2027-01-12",
      "sentAt": "2026-12-13T16:17:43.674Z",
      "viewedAt": null,
      "assignedBy": {
        "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
        "name": "Kavya Nair",
        "avatarUrl": null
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
| `items[].assignmentId` | string, UUID | Id of the sent plan |
| `items[].kind` | string: WORKOUT or DIET | Kind |
| `items[].planId` | string, UUID | Id of the fixed copy made when it was sent |
| `items[].title` | string | Title |
| `items[].status` | string: ACTIVE or ARCHIVED | At most one ACTIVE plan of each kind per member |
| `items[].note` | string, or null | Note from the sender |
| `items[].startDate` | string, YYYY-MM-DD (IST calendar day), or null | Start |
| `items[].endDate` | string, YYYY-MM-DD (IST calendar day), or null | End. Nothing is archived automatically on this day |
| `items[].sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `items[].viewedAt` | string, ISO 8601 date-time in UTC, or null | When the member first opened it |
| `items[].assignedBy` | object | Who sent it |
| `items[].assignedBy.userId` | string, UUID | User id |
| `items[].assignedBy.name` | string, or null | User name |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | status, kind, limit or cursor breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |
| 403 Forbidden | `MEMBER_NOT_ASSIGNED` | A trainer who is not assigned to this member |
| 403 Forbidden | `GYM_FORBIDDEN` | Active in the gym, but without the role this needs |
| 404 Not Found | `MEMBER_NOT_FOUND` | No member with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "kind", "message": "Invalid option: expected one of \"WORKOUT\"|\"DIET\""}], "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/plans", "timestamp": "2026-12-13T16:17:43.738Z", "requestId": "ea2ecf2b-906f-42e8-9f59-58608e06eb91"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.467Z", "requestId": "186d3537-bcef-4c86-a105-2980641a9f98"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.468Z", "requestId": "51504c34-8343-4d54-8f45-c384c46ec5b2"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.470Z", "requestId": "f16e6003-e5a8-441e-8773-e25e8d882f7d"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.473Z", "requestId": "bced88d9-8dc9-4ca0-bcc3-7ed786f13fed"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.477Z", "requestId": "42c63239-6b63-477c-af5c-dcb02bd55d96"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.481Z", "requestId": "8f93fd2e-4f0c-4443-8477-bc76fa025aeb"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/members/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/plans", "timestamp": "2026-12-13T16:17:36.484Z", "requestId": "6284bf78-3d86-4273-9527-407da767fa4d"}
{"statusCode": 403, "error": "Forbidden", "code": "MEMBER_NOT_ASSIGNED", "message": "This member is not assigned to you.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/1863af0b-5c0c-4539-91d1-42160769ef85/plans", "timestamp": "2026-12-13T16:17:43.007Z", "requestId": "23940e34-71f2-4044-9a46-c1bf9a3411d6"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/f7c3b6da-1e4c-406a-b9b2-cdc078f6821a/plans", "timestamp": "2026-12-13T16:17:48.653Z", "requestId": "b25dca95-7ece-43e0-ab73-9707c2365a8a"}
{"statusCode": 404, "error": "Not Found", "code": "MEMBER_NOT_FOUND", "message": "Member not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/members/00000000-0000-4000-8000-000000000000/plans", "timestamp": "2026-12-13T16:17:43.744Z", "requestId": "c76e9421-d8d3-4d52-a48a-c54b0163da5f"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/members/f7c3b6da-1e4c-406a-b9b2-cdc078f6821a/plans", "timestamp": "2026-12-13T16:17:48.648Z", "requestId": "59291ea2-f671-40db-bb51-11c45a442ea9"}
```

## POST /gyms/{gymId}/plan-assignments/{assignmentId}/archive: Archive a sent plan

- **Method and path:** `POST /api/v1/gyms/{gymId}/plan-assignments/{assignmentId}/archive`
- **Access:** Owner, or the trainer who sent it.
- **What it does:** The member still sees it with `status=ARCHIVED`. It cannot be made active again: send it again instead. No request body. Refused in read-only gyms (`GYM_READ_ONLY`) and suspended gyms (`GYM_SUSPENDED`).
- **Database:** Sets the plan ARCHIVED and writes `plan.archived`.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `gymId` | string, UUID | Yes | Gym id. A value that is not a UUID answers the same 404 as an unknown gym |
| `assignmentId` | string, UUID | Yes | Id of a sent plan |

**Query parameters**: none

**Request body**: none

**Example request**

```http
POST /api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plan-assignments/7d41fd00-9b9f-4db5-9d3c-f745df728164/archive HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "assignmentId": "7d41fd00-9b9f-4db5-9d3c-f745df728164",
  "kind": "WORKOUT",
  "planId": "44e10345-1de5-49f7-ad59-5303b94a5534",
  "title": "Push Pull Legs v2",
  "status": "ARCHIVED",
  "note": "Start light in the first week",
  "startDate": "2026-12-13",
  "endDate": "2027-01-12",
  "sentAt": "2026-12-13T16:17:43.674Z",
  "viewedAt": "2026-12-13T16:17:43.765Z",
  "assignedBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair",
    "avatarUrl": null
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `assignmentId` | string, UUID | Id of the sent plan |
| `kind` | string: WORKOUT or DIET | Kind |
| `planId` | string, UUID | Id of the fixed copy made when it was sent |
| `title` | string | Title |
| `status` | string: ACTIVE or ARCHIVED | At most one ACTIVE plan of each kind per member |
| `note` | string, or null | Note from the sender |
| `startDate` | string, YYYY-MM-DD (IST calendar day), or null | Start |
| `endDate` | string, YYYY-MM-DD (IST calendar day), or null | End. Nothing is archived automatically on this day |
| `sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `viewedAt` | string, ISO 8601 date-time in UTC, or null | When the member first opened it |
| `assignedBy` | object | Who sent it |
| `assignedBy.userId` | string, UUID | User id |
| `assignedBy.name` | string, or null | User name |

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
| 404 Not Found | `ASSIGNMENT_NOT_FOUND` | No sent plan with this id in this gym |
| 404 Not Found | `GYM_NOT_FOUND` | The caller is not active in this gym, or the gym does not exist |
| 409 Conflict | `ASSIGNMENT_ALREADY_ARCHIVED` | The plan was archived before |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plan-assignments/a3bb189e-8bf9-3888-9912-ace4e6543002/archive", "timestamp": "2026-12-13T16:17:36.486Z", "requestId": "1a02f167-afeb-4323-892e-574ef4a7f8f5"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plan-assignments/a3bb189e-8bf9-3888-9912-ace4e6543002/archive", "timestamp": "2026-12-13T16:17:36.487Z", "requestId": "9cc83f38-a5fa-482c-bc44-4510b6889c3c"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plan-assignments/a3bb189e-8bf9-3888-9912-ace4e6543002/archive", "timestamp": "2026-12-13T16:17:36.489Z", "requestId": "bd8a8d6b-b84f-4db1-b57a-d2f1d48a1974"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plan-assignments/a3bb189e-8bf9-3888-9912-ace4e6543002/archive", "timestamp": "2026-12-13T16:17:36.492Z", "requestId": "fd06e36a-260e-483b-ba6b-11aeaef68f7b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plan-assignments/a3bb189e-8bf9-3888-9912-ace4e6543002/archive", "timestamp": "2026-12-13T16:17:36.496Z", "requestId": "9c9cb167-610c-4b0b-93d7-4b965bb65f0d"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plan-assignments/a3bb189e-8bf9-3888-9912-ace4e6543002/archive", "timestamp": "2026-12-13T16:17:36.499Z", "requestId": "52bc4681-a38b-4dd9-8cae-ed137112325a"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/gyms/6f0c2a7e-3b1d-4f5a-9c8e-2d7b1a4e5f60/plan-assignments/a3bb189e-8bf9-3888-9912-ace4e6543002/archive", "timestamp": "2026-12-13T16:17:36.503Z", "requestId": "bcae07c6-c945-4d98-aca1-916094910065"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_FORBIDDEN", "message": "You do not have permission to do this in this gym.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plan-assignments/00000000-0000-4000-8000-000000000000/archive", "timestamp": "2026-12-13T16:17:48.696Z", "requestId": "b413b5fe-af6c-44b1-b891-7ea26380cd43"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_READ_ONLY", "message": "This gym is read-only because its subscription is not active.", "path": "/api/v1/gyms/5a3dcb16-4b11-4e59-a261-c8b6769a1d94/plan-assignments/00000000-0000-4000-8000-000000000000/archive", "timestamp": "2026-12-13T16:17:48.716Z", "requestId": "cbc48cf4-edda-4a25-b1eb-1fc4701c5369"}
{"statusCode": 403, "error": "Forbidden", "code": "GYM_SUSPENDED", "message": "This gym has been suspended.", "path": "/api/v1/gyms/63bd4f97-1e90-4692-8722-6231908fd275/plan-assignments/00000000-0000-4000-8000-000000000000/archive", "timestamp": "2026-12-13T16:17:48.722Z", "requestId": "44dab9e2-1050-482e-8d32-995cb3649cf5"}
{"statusCode": 404, "error": "Not Found", "code": "ASSIGNMENT_NOT_FOUND", "message": "Plan assignment not found.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plan-assignments/00000000-0000-4000-8000-000000000000/archive", "timestamp": "2026-12-13T16:17:43.818Z", "requestId": "e213f299-3fa8-49f1-af26-29d8d6f9e2c5"}
{"statusCode": 404, "error": "Not Found", "code": "GYM_NOT_FOUND", "message": "Gym not found.", "path": "/api/v1/gyms/90d5f7c0-62e4-49ab-ba85-d7d50247ffa1/plan-assignments/00000000-0000-4000-8000-000000000000/archive", "timestamp": "2026-12-13T16:17:48.690Z", "requestId": "b2908603-6efb-49e5-bd0a-16e9bbba4837"}
{"statusCode": 409, "error": "Conflict", "code": "ASSIGNMENT_ALREADY_ARCHIVED", "message": "This plan has already been archived.", "path": "/api/v1/gyms/bcd183e5-f263-483d-ab3f-c2489a2b08d9/plan-assignments/7d41fd00-9b9f-4db5-9d3c-f745df728164/archive", "timestamp": "2026-12-13T16:17:43.811Z", "requestId": "9499a1ee-02ee-4133-ab43-a167ab8f1b13"}
```

## GET /users/me/plans: My plans

- **Method and path:** `GET /api/v1/users/me/plans`
- **Access:** Any signed-in user.
- **What it does:** From every gym where the person is an active member, newest first.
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
| `status` | string | No | `ACTIVE` | `ACTIVE` or `ARCHIVED`; any case |
| `kind` | string | No | both | `WORKOUT` or `DIET`; any case |
| `limit` | integer | No | 50 | 1 to 100 |
| `cursor` | string, UUID | No | none | `nextCursor` of the previous page. Keep the other filters unchanged |

**Request body**: none

**Example request**

```http
GET /api/v1/users/me/plans HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response:** `200 OK`

```json
{
  "items": [
    {
      "assignmentId": "13594870-b88b-46b8-bc7b-a03ad7de5a05",
      "kind": "DIET",
      "planId": "d5e64689-9aff-47df-a461-bba4178734bc",
      "title": "Lean Bulk 2600 v2",
      "status": "ACTIVE",
      "note": "Start light in the first week",
      "startDate": "2026-12-13",
      "endDate": "2027-01-12",
      "sentAt": "2026-12-13T16:17:43.683Z",
      "viewedAt": null,
      "assignedBy": {
        "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
        "name": "Kavya Nair",
        "avatarUrl": null
      },
      "gym": {
        "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
        "gymName": "Iron Temple Gym"
      }
    },
    {
      "assignmentId": "7d41fd00-9b9f-4db5-9d3c-f745df728164",
      "kind": "WORKOUT",
      "planId": "44e10345-1de5-49f7-ad59-5303b94a5534",
      "title": "Push Pull Legs v2",
      "status": "ACTIVE",
      "note": "Start light in the first week",
      "startDate": "2026-12-13",
      "endDate": "2027-01-12",
      "sentAt": "2026-12-13T16:17:43.674Z",
      "viewedAt": null,
      "assignedBy": {
        "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
        "name": "Kavya Nair",
        "avatarUrl": null
      },
      "gym": {
        "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
        "gymName": "Iron Temple Gym"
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
| `items[].assignmentId` | string, UUID | Id of the sent plan |
| `items[].kind` | string: WORKOUT or DIET | Kind |
| `items[].planId` | string, UUID | Id of the fixed copy made when it was sent |
| `items[].title` | string | Title |
| `items[].status` | string: ACTIVE or ARCHIVED | At most one ACTIVE plan of each kind per member |
| `items[].note` | string, or null | Note from the sender |
| `items[].startDate` | string, YYYY-MM-DD (IST calendar day), or null | Start |
| `items[].endDate` | string, YYYY-MM-DD (IST calendar day), or null | End. Nothing is archived automatically on this day |
| `items[].sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `items[].viewedAt` | string, ISO 8601 date-time in UTC, or null | When the member first opened it |
| `items[].assignedBy` | object | Who sent it |
| `items[].assignedBy.userId` | string, UUID | User id |
| `items[].assignedBy.name` | string, or null | User name |
| `items[].gym` | object | The gym it came from |
| `items[].gym.gymId` | string, UUID | Gym id |
| `items[].gym.gymName` | string | Gym name |
| `nextCursor` | string, or null | Send it as `cursor` to get the next page; null on the last page |

**Error responses**

| Status | Code | When |
|---|---|---|
| 400 Bad Request | `VALIDATION_FAILED` | status, kind, limit or cursor breaks a rule |
| 401 Unauthorized | `TOKEN_MISSING` | No Authorization header |
| 401 Unauthorized | `TOKEN_INVALID` | Malformed header, bad signature, or not a CALFIT token |
| 401 Unauthorized | `TOKEN_EXPIRED` | The access token is older than 15 minutes: refresh it |
| 401 Unauthorized | `SESSION_INVALID` | The session does not exist or has expired |
| 401 Unauthorized | `SESSION_REVOKED` | The session was ended by logout, logout-all, a refresh or reuse detection |
| 403 Forbidden | `ACCOUNT_SUSPENDED` | The account is suspended |
| 403 Forbidden | `ACCOUNT_DELETED` | The account is deleted |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 400, "error": "Bad Request", "code": "VALIDATION_FAILED", "message": "Validation failed", "details": [{"field": "status", "message": "Invalid option: expected one of \"ACTIVE\"|\"ARCHIVED\""}], "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:43.758Z", "requestId": "56c3809b-05a0-4670-b055-a80176d88056"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:36.504Z", "requestId": "a6c43393-8338-4c2d-8591-85e9793780eb"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:36.506Z", "requestId": "c2be4621-64c0-4627-8f02-4eee2bc4d245"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:36.507Z", "requestId": "79289391-36c3-44de-862a-9ea1a5d770db"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:36.510Z", "requestId": "3d81a246-ac8c-492e-acdd-5119fd9e1908"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:36.514Z", "requestId": "05279ca3-5d0a-46aa-a263-81c343ea52aa"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:36.518Z", "requestId": "c75ca3cd-ad62-4740-b731-bcb7deb2dbd0"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/plans", "timestamp": "2026-12-13T16:17:36.521Z", "requestId": "2a2e5ae4-d9a6-43e3-9c3b-13c5627c1d14"}
```

## GET /users/me/plans/{assignmentId}: One of my plans in full

- **Method and path:** `GET /api/v1/users/me/plans/{assignmentId}`
- **Access:** Any signed-in user for their own plans.
- **What it does:** A workout plan has `exercises`; a diet plan has `targetCalories` and `meals`.
- **Database:** Sets `viewedAt` the first time the plan is opened.

**Request headers**

| Header | Required | Value |
|---|---|---|
| `Authorization` | Yes | `Bearer ` and the access token |
| `X-Request-Id` | No | 8 to 64 characters: letters, digits, `.`, `_`, `-`. Returned in the response; a UUID is made when it is missing |

**Path parameters**

| Name | Type | Required | Meaning |
|---|---|---|---|
| `assignmentId` | string, UUID | Yes | Id of a sent plan |

**Query parameters**: none

**Request body**: none

**Example request (A workout plan)**

```http
GET /api/v1/users/me/plans/7d41fd00-9b9f-4db5-9d3c-f745df728164 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (A workout plan):** `200 OK`

```json
{
  "assignmentId": "7d41fd00-9b9f-4db5-9d3c-f745df728164",
  "kind": "WORKOUT",
  "planId": "44e10345-1de5-49f7-ad59-5303b94a5534",
  "title": "Push Pull Legs v2",
  "status": "ACTIVE",
  "note": "Start light in the first week",
  "startDate": "2026-12-13",
  "endDate": "2027-01-12",
  "sentAt": "2026-12-13T16:17:43.674Z",
  "viewedAt": "2026-12-13T16:17:43.765Z",
  "assignedBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair",
    "avatarUrl": null
  },
  "gym": {
    "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
    "gymName": "Iron Temple Gym"
  },
  "plan": {
    "title": "Push Pull Legs v2",
    "description": "Three day split",
    "exercises": [
      {
        "dayLabel": "Day 1 - Push",
        "exerciseName": "Bench press",
        "sets": 4,
        "reps": "8-12",
        "restSeconds": 90,
        "notes": "Keep the shoulder blades back"
      },
      {
        "dayLabel": "Day 2 - Pull",
        "exerciseName": "Barbell row",
        "sets": 4,
        "reps": "10",
        "restSeconds": null,
        "notes": null
      }
    ]
  }
}
```

**Example request (A diet plan)**

```http
GET /api/v1/users/me/plans/13594870-b88b-46b8-bc7b-a03ad7de5a05 HTTP/1.1
Host: localhost:3000
Authorization: Bearer <accessToken>
```

**Success response (A diet plan):** `200 OK`

```json
{
  "assignmentId": "13594870-b88b-46b8-bc7b-a03ad7de5a05",
  "kind": "DIET",
  "planId": "d5e64689-9aff-47df-a461-bba4178734bc",
  "title": "Lean Bulk 2600 v2",
  "status": "ACTIVE",
  "note": "Start light in the first week",
  "startDate": "2026-12-13",
  "endDate": "2027-01-12",
  "sentAt": "2026-12-13T16:17:43.683Z",
  "viewedAt": "2026-12-13T16:17:43.778Z",
  "assignedBy": {
    "userId": "48e3c2b0-9116-4e5a-abd9-70f34678542d",
    "name": "Kavya Nair",
    "avatarUrl": null
  },
  "gym": {
    "gymId": "bcd183e5-f263-483d-ab3f-c2489a2b08d9",
    "gymName": "Iron Temple Gym"
  },
  "plan": {
    "title": "Lean Bulk 2600 v2",
    "description": "High protein vegetarian",
    "targetCalories": 2600,
    "meals": [
      {
        "dayLabel": "Every day",
        "mealName": "Breakfast",
        "timeOfDay": "08:00",
        "description": "Oats 80 g, milk 250 ml, banana 1",
        "calories": 520,
        "proteinG": 22.5,
        "carbsG": 78,
        "fatG": 11.2
      },
      {
        "dayLabel": null,
        "mealName": "Lunch",
        "timeOfDay": null,
        "description": "Dal 1 bowl, rice 150 g, curd 100 g",
        "calories": null,
        "proteinG": null,
        "carbsG": null,
        "fatG": null
      }
    ]
  }
}
```

**Response fields**

| Field | Type | Meaning |
|---|---|---|
| `assignmentId` | string, UUID | Id of the sent plan |
| `kind` | string: WORKOUT or DIET | Kind |
| `planId` | string, UUID | Id of the fixed copy made when it was sent |
| `title` | string | Title |
| `status` | string: ACTIVE or ARCHIVED | At most one ACTIVE plan of each kind per member |
| `note` | string, or null | Note from the sender |
| `startDate` | string, YYYY-MM-DD (IST calendar day), or null | Start |
| `endDate` | string, YYYY-MM-DD (IST calendar day), or null | End. Nothing is archived automatically on this day |
| `sentAt` | string, ISO 8601 date-time in UTC | When it was sent |
| `viewedAt` | string, ISO 8601 date-time in UTC, or null | When the member first opened it |
| `assignedBy` | object | Who sent it |
| `assignedBy.userId` | string, UUID | User id |
| `assignedBy.name` | string, or null | User name |
| `gym` | object | The gym it came from |
| `gym.gymId` | string, UUID | Gym id |
| `gym.gymName` | string | Gym name |
| `plan` | object | The plan as it was sent |
| `plan.title` | string | Title |
| `plan.description` | string, or null | Description |
| `plan.exercises` | array of objects | Workout plans only |
| `plan.exercises[].dayLabel` | string | Day label; `Day 1` when not sent |
| `plan.exercises[].exerciseName` | string | Exercise |
| `plan.exercises[].sets` | integer | Sets |
| `plan.exercises[].reps` | string | A number like `10` or a range like `8-12` |
| `plan.exercises[].restSeconds` | integer, or null | Rest between sets |
| `plan.exercises[].notes` | string, or null | Notes |
| `plan.targetCalories` | integer, or null | Diet plans only |
| `plan.meals` | array of objects | Diet plans only |
| `plan.meals[].dayLabel` | string, or null | Day label |
| `plan.meals[].mealName` | string | Meal |
| `plan.meals[].timeOfDay` | string, or null | Free text, for example `08:00` |
| `plan.meals[].description` | string | What to eat |
| `plan.meals[].calories` | integer, or null | kcal |
| `plan.meals[].proteinG` | number, or null | Protein in grams |
| `plan.meals[].carbsG` | number, or null | Carbohydrates in grams |
| `plan.meals[].fatG` | number, or null | Fat in grams |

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
| 404 Not Found | `PLAN_NOT_FOUND` | Not a plan of this person, or their membership is no longer active |

Exact bodies, one per line, in the order of the table:

```json
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_MISSING", "message": "Authentication required.", "path": "/api/v1/users/me/plans/a3bb189e-8bf9-3888-9912-ace4e6543002", "timestamp": "2026-12-13T16:17:36.522Z", "requestId": "e0863dc6-d45b-4c20-aa1e-dd7252cbbcf8"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_INVALID", "message": "Invalid authentication token.", "path": "/api/v1/users/me/plans/a3bb189e-8bf9-3888-9912-ace4e6543002", "timestamp": "2026-12-13T16:17:36.524Z", "requestId": "99c7313c-556a-4963-9dbb-66e36e6eea25"}
{"statusCode": 401, "error": "Unauthorized", "code": "TOKEN_EXPIRED", "message": "The access token has expired.", "path": "/api/v1/users/me/plans/a3bb189e-8bf9-3888-9912-ace4e6543002", "timestamp": "2026-12-13T16:17:36.525Z", "requestId": "1e755c55-a6c8-40f7-91d8-0fe49648c66b"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_INVALID", "message": "This session is no longer valid.", "path": "/api/v1/users/me/plans/a3bb189e-8bf9-3888-9912-ace4e6543002", "timestamp": "2026-12-13T16:17:36.529Z", "requestId": "fa3f4544-cbbe-4a69-a92c-815c884e17e3"}
{"statusCode": 401, "error": "Unauthorized", "code": "SESSION_REVOKED", "message": "This session has been signed out.", "path": "/api/v1/users/me/plans/a3bb189e-8bf9-3888-9912-ace4e6543002", "timestamp": "2026-12-13T16:17:36.532Z", "requestId": "6b97c700-3325-437d-9416-ef3d8a051152"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_SUSPENDED", "message": "This account has been suspended.", "path": "/api/v1/users/me/plans/a3bb189e-8bf9-3888-9912-ace4e6543002", "timestamp": "2026-12-13T16:17:36.536Z", "requestId": "d1e4838e-2b79-4f3d-ac1c-5dae35704ec7"}
{"statusCode": 403, "error": "Forbidden", "code": "ACCOUNT_DELETED", "message": "This account is no longer available.", "path": "/api/v1/users/me/plans/a3bb189e-8bf9-3888-9912-ace4e6543002", "timestamp": "2026-12-13T16:17:36.539Z", "requestId": "a04df82c-be36-41cf-9b3c-be335ee543ac"}
{"statusCode": 404, "error": "Not Found", "code": "PLAN_NOT_FOUND", "message": "Plan not found.", "path": "/api/v1/users/me/plans/00000000-0000-4000-8000-000000000000", "timestamp": "2026-12-13T16:17:43.790Z", "requestId": "b7a2acbe-b455-4d04-9bc6-9591b3e72684"}
```
