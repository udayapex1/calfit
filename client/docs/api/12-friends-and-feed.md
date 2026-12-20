# Friends and the activity feed

Following people, the activity feed, likes, cheers, blocking and reporting. General rules, tokens and the error format are in [README.md](README.md).

Posts are made by the server: when a workout sets a record (logged at most 7 days back), when a badge is earned, and on a check-in if the person shares those. They go when the workout, badge or check-in goes.

`PERSON_NOT_FOUND` (404) is the answer for someone who does not exist, is under 18, or is blocked in either direction. `POST_NOT_FOUND` (404) is the answer for a post that is gone or not visible to you. The examples were captured on 20 December 2026 with test data.

| Endpoint | Purpose | Access |
|---|---|---|
| `GET /users/me/feed` | Activity feed | Signed in |
| `GET /users/me/people/search` | Find people | Signed in |
| `GET /users/me/people/suggestions` | People at my gyms | Signed in |
| `GET /users/me/follow-requests` | Follow requests | Signed in |
| `POST /users/me/follow-requests/{userId}` | Answer a follow request | Signed in |
| `GET /users/me/blocked` | People I blocked | Signed in |
| `GET /users/me/sharing` | What I share | Signed in |
| `PATCH /users/me/sharing` | Change what I share | Signed in |
| `GET /people/{userId}` | A profile | Signed in |
| `GET /people/{userId}/posts` | Activity of one person | Signed in |
| `GET /people/{userId}/followers` | Followers | Signed in |
| `GET /people/{userId}/following` | Following | Signed in |
| `PUT /people/{userId}/follow` | Follow | Signed in, 18 or over |
| `DELETE /people/{userId}/follow` | Stop following | Signed in |
| `DELETE /people/{userId}/follower` | Remove a follower | Signed in |
| `POST /people/{userId}/cheer` | Cheer a friend | Signed in, 18 or over |
| `PUT /people/{userId}/block` | Block | Signed in |
| `DELETE /people/{userId}/block` | Unblock | Signed in |
| `POST /people/{userId}/report` | Report a person | Signed in |
| `PUT /posts/{postId}/like` | Like a post | Signed in |
| `DELETE /posts/{postId}/like` | Take a like back | Signed in |
| `DELETE /posts/{postId}` | Delete my post | Author |
| `POST /posts/{postId}/report` | Report a post | Signed in |

## GET /users/me/feed: Activity feed

`scope=following` (default): my own posts, records and badges of people I follow, and check-ins of friends who share them. `scope=gym`: new records of people with a public profile in my gyms. A friend is someone I follow who follows me back.

Query: `scope`, `limit` (1-50, default 20), `cursor`. A page can hold fewer items than asked for; only `nextCursor: null` means the end.

`kind` is `RECORD` (`records` has the lifts), `BADGE` (`badge`) or `CHECK_IN` (`gymName`). `previousKg` is the weight of the record before, or null for a first record. A record that the gym declined leaves the feed. Errors: `VALIDATION_FAILED` (400).

**Success response** `200 OK`

```json
{
  "items": [
    {
      "postId": "cd3516fc-357b-45da-a162-da58df306cda",
      "kind": "RECORD",
      "createdAt": "2026-12-20T14:18:31.031Z",
      "author": {
        "userId": "9264f07e-4ac2-4f11-8ecd-74a5e1c27d19",
        "name": "Kabir Das",
        "username": "kabir",
        "avatarUrl": null
      },
      "isMine": false,
      "records": [
        {
          "exercise": "SQUAT",
          "name": "Squat",
          "weightKg": 80,
          "reps": 5,
          "performedOn": "2026-12-20",
          "verified": false,
          "previousKg": null
        }
      ],
      "badge": null,
      "gymName": null,
      "likesCount": 0,
      "likedByMe": false
    }
  ],
  "nextCursor": null
}
```

## GET /users/me/people/search: Find people

Query: `q`, 2 to 60 characters, with or without a leading `@`. Matches part of a name or username of public profiles in my gyms, public profiles that switched on `isDiscoverable`, and people I follow. The exact username finds anyone. People under 18 and blocked people are never found, and phone numbers are never searched. At most 30 results. Errors: `VALIDATION_FAILED` (400).

**Success response** `200 OK`

```json
{
  "items": [
    {
      "userId": "9264f07e-4ac2-4f11-8ecd-74a5e1c27d19",
      "name": "Kabir Das",
      "username": "kabir",
      "avatarUrl": null,
      "isPrivate": false,
      "relation": {
        "isMe": false,
        "follow": "FOLLOWING",
        "followsMe": true,
        "requestedMe": false,
        "friends": true
      }
    }
  ]
}
```

## GET /users/me/people/suggestions: People at my gyms

Public profiles in my gyms that I do not follow. At most 30.

**Success response** `200 OK`

```json
{
  "items": []
}
```

## GET /users/me/follow-requests: Follow requests

People waiting for an answer, newest first. Only a private profile gets requests.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "userId": "a90fe17a-48e8-4d44-8296-27f0afc0e469",
      "name": "Riya Sen",
      "username": "riya",
      "avatarUrl": null,
      "isPrivate": false,
      "relation": {
        "isMe": false,
        "follow": "NONE",
        "followsMe": false,
        "requestedMe": true,
        "friends": false
      }
    }
  ]
}
```

## POST /users/me/follow-requests/{userId}: Answer a follow request

Someone who is declined is not told. Errors: `FOLLOW_REQUEST_NOT_FOUND`, `PERSON_NOT_FOUND` (404).

**Request body**

```json
{
  "accept": true
}
```

**Success response** `200 OK`

```json
{
  "userId": "a90fe17a-48e8-4d44-8296-27f0afc0e469",
  "name": "Riya Sen",
  "username": "riya",
  "avatarUrl": null,
  "isPrivate": false,
  "relation": {
    "isMe": false,
    "follow": "NONE",
    "followsMe": true,
    "requestedMe": false,
    "friends": false
  }
}
```

## GET /users/me/blocked: People I blocked

**Success response** `200 OK`

```json
{
  "items": [
    {
      "userId": "d7ba6de7-ff07-4fba-98ff-08b62c68618e",
      "name": "Omar Khan",
      "username": "omar",
      "avatarUrl": null
    }
  ]
}
```

## GET /users/me/sharing: What I share

**Success response** `200 OK`

```json
{
  "shareAchievements": true,
  "shareCheckIns": false,
  "isDiscoverable": false
}
```

## PATCH /users/me/sharing: Change what I share

Send only what changes. Switching something off also hides what was shared before.

| Setting | Default | Meaning |
|---|---|---|
| `shareAchievements` | on | Records and badges in feeds and on the profile |
| `shareCheckIns` | off | Friends see each check-in, with the gym |
| `isDiscoverable` | off | People outside my gyms can find me by name |

Errors: `VALIDATION_FAILED` (400), `SOCIAL_ADULTS_ONLY` (403) when someone under 18 switches on one of the last two.

**Request body**

```json
{
  "shareCheckIns": true
}
```

**Success response** `200 OK`

```json
{
  "shareAchievements": true,
  "shareCheckIns": true,
  "isDiscoverable": false
}
```

## GET /people/{userId}: A profile

Also works for my own id. For a private profile that I do not follow, `canSeeActivity` is false and `bio` and `stats` are null. `stats` is also null when the person does not share achievements. `gyms` names only gyms we share, or all of them for a friend.

**Success response** `200 OK`

```json
{
  "userId": "9264f07e-4ac2-4f11-8ecd-74a5e1c27d19",
  "name": "Kabir Das",
  "username": "kabir",
  "avatarUrl": null,
  "isPrivate": false,
  "relation": {
    "isMe": false,
    "follow": "FOLLOWING",
    "followsMe": true,
    "requestedMe": false,
    "friends": true
  },
  "bio": "Squats on Mondays",
  "followersCount": 1,
  "followingCount": 1,
  "canSeeActivity": true,
  "gyms": [],
  "stats": {
    "currentStreak": 0,
    "longestStreak": 0,
    "badges": [],
    "records": [
      {
        "exercise": "SQUAT",
        "name": "Squat",
        "weightKg": 80,
        "reps": 5,
        "performedOn": "2026-12-20",
        "verified": false
      }
    ]
  },
  "canCheer": true
}
```

## GET /people/{userId}/posts: Activity of one person

The posts that I may see, newest first. Query: `limit`, `cursor`.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "postId": "cd3516fc-357b-45da-a162-da58df306cda",
      "kind": "RECORD",
      "createdAt": "2026-12-20T14:18:31.031Z",
      "author": {
        "userId": "9264f07e-4ac2-4f11-8ecd-74a5e1c27d19",
        "name": "Kabir Das",
        "username": "kabir",
        "avatarUrl": null
      },
      "isMine": false,
      "records": [
        {
          "exercise": "SQUAT",
          "name": "Squat",
          "weightKg": 80,
          "reps": 5,
          "performedOn": "2026-12-20",
          "verified": false,
          "previousKg": null
        }
      ],
      "badge": null,
      "gymName": null,
      "likesCount": 0,
      "likedByMe": false
    }
  ],
  "nextCursor": null
}
```

## GET /people/{userId}/followers: Followers

Empty for a private profile that I do not follow. Query: `limit`, `cursor`.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "userId": "d7ba6de7-ff07-4fba-98ff-08b62c68618e",
      "name": "Omar Khan",
      "username": "omar",
      "avatarUrl": null,
      "isPrivate": false,
      "relation": {
        "isMe": false,
        "follow": "NONE",
        "followsMe": true,
        "requestedMe": false,
        "friends": false
      }
    },
    {
      "userId": "9264f07e-4ac2-4f11-8ecd-74a5e1c27d19",
      "name": "Kabir Das",
      "username": "kabir",
      "avatarUrl": null,
      "isPrivate": false,
      "relation": {
        "isMe": false,
        "follow": "FOLLOWING",
        "followsMe": true,
        "requestedMe": false,
        "friends": true
      }
    }
  ],
  "nextCursor": null
}
```

## GET /people/{userId}/following: Following

Same rules as followers.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "userId": "d2184f2a-43e9-49f9-8f43-ec83cd0ae133",
      "name": "Meera Iyer",
      "username": "meera",
      "avatarUrl": null,
      "isPrivate": true,
      "relation": {
        "isMe": false,
        "follow": "FOLLOWING",
        "followsMe": false,
        "requestedMe": false,
        "friends": false
      }
    },
    {
      "userId": "9264f07e-4ac2-4f11-8ecd-74a5e1c27d19",
      "name": "Kabir Das",
      "username": "kabir",
      "avatarUrl": null,
      "isPrivate": false,
      "relation": {
        "isMe": false,
        "follow": "FOLLOWING",
        "followsMe": true,
        "requestedMe": false,
        "friends": true
      }
    }
  ],
  "nextCursor": null
}
```

## PUT /people/{userId}/follow: Follow

A public profile is followed at once (`FOLLOWING`), a private one is asked (`REQUESTED`). Repeating it changes nothing. Errors: `SOCIAL_ADULTS_ONLY` (403), `CANNOT_FOLLOW_YOURSELF`, `TOO_MANY_FOLLOWING` (409).

**Success response** `200 OK`

```json
{
  "userId": "9264f07e-4ac2-4f11-8ecd-74a5e1c27d19",
  "name": "Kabir Das",
  "username": "kabir",
  "avatarUrl": null,
  "isPrivate": false,
  "relation": {
    "isMe": false,
    "follow": "FOLLOWING",
    "followsMe": false,
    "requestedMe": false,
    "friends": false
  }
}
```

## DELETE /people/{userId}/follow: Stop following

Also takes back a request.

**Success response** `200 OK`

```json
{
  "userId": "d2184f2a-43e9-49f9-8f43-ec83cd0ae133",
  "name": "Meera Iyer",
  "username": "meera",
  "avatarUrl": null,
  "isPrivate": true,
  "relation": {
    "isMe": false,
    "follow": "NONE",
    "followsMe": false,
    "requestedMe": false,
    "friends": false
  }
}
```

## DELETE /people/{userId}/follower: Remove a follower

They are not told.

**Success response** `200 OK`

```json
{
  "userId": "d7ba6de7-ff07-4fba-98ff-08b62c68618e",
  "name": "Omar Khan",
  "username": "omar",
  "avatarUrl": null,
  "isPrivate": false,
  "relation": {
    "isMe": false,
    "follow": "NONE",
    "followsMe": false,
    "requestedMe": false,
    "friends": false
  }
}
```

## POST /people/{userId}/cheer: Cheer a friend

One a day for each friend. `kind` is `STRONG`, `FIRE`, `PROUD` or `MISS_YOU`; the text is fixed. The friend gets a push notification. Errors: `NOT_FRIENDS`, `SOCIAL_ADULTS_ONLY` (403), `ALREADY_CHEERED` (409).

**Request body**

```json
{
  "kind": "STRONG"
}
```

**Success response** `200 OK`

```json
{
  "sent": true
}
```

## PUT /people/{userId}/block: Block

Ends following in both directions. Neither finds the other in search, profiles, feeds or the leaderboard any more. Errors: `CANNOT_BLOCK_YOURSELF` (409).

**Success response** `204 No Content`, no body.

## DELETE /people/{userId}/block: Unblock

Does not bring the following back.

**Success response** `204 No Content`, no body.

## POST /people/{userId}/report: Report a person

`reason` is `SPAM`, `INAPPROPRIATE`, `HARASSMENT`, `FAKE_ACCOUNT` or `OTHER`; `details` is optional, up to 500 characters. Works after blocking too. Errors: `TOO_MANY_REPORTS` (429).

**Request body**

```json
{
  "reason": "HARASSMENT"
}
```

**Success response** `200 OK`

```json
{
  "received": true
}
```

## PUT /posts/{postId}/like: Like a post

Repeating it changes nothing. The author is told in the app, without a push.

**Success response** `200 OK`

```json
{
  "postId": "cd3516fc-357b-45da-a162-da58df306cda",
  "likedByMe": true,
  "likesCount": 1
}
```

## DELETE /posts/{postId}/like: Take a like back

**Success response** `200 OK`

```json
{
  "postId": "cd3516fc-357b-45da-a162-da58df306cda",
  "likedByMe": false,
  "likesCount": 0
}
```

## DELETE /posts/{postId}: Delete my post

The workout, badge or check-in stays.

**Success response** `204 No Content`, no body.

## POST /posts/{postId}/report: Report a post

Same body as for a person.

**Request body**

```json
{
  "reason": "SPAM",
  "details": "Not a real lift"
}
```

**Success response** `200 OK`

```json
{
  "received": true
}
```
