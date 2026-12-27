# Friends and the activity feed

Following people, the activity feed, written posts with photos, comments, likes, cheers, blocking and reporting. General rules, tokens and the error format are in [README.md](README.md).

People write posts themselves, with or without a photo. The server makes the others: when a workout sets a record (logged at most 7 days back), when a badge is earned, and on a check-in if the person shares those. Those go when the workout, badge or check-in goes.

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
| `POST /users/me/uploads` | Permission to upload a photo | Signed in |
| `POST /posts` | Write a post | Signed in, 18 or over |
| `GET /posts/{postId}` | One post | Signed in |
| `GET /posts/{postId}/comments` | Comments on a post | Signed in |
| `POST /posts/{postId}/comments` | Comment on a post | Signed in, 18 or over |
| `DELETE /comments/{commentId}` | Delete a comment | Its author, or the author of the post |
| `POST /comments/{commentId}/report` | Report a comment | Signed in |
| `PUT /users/me/photo` | Set my profile photo | Signed in |
| `DELETE /users/me/photo` | Remove my profile photo | Signed in |

## GET /users/me/feed: Activity feed

`scope=following` (default): my own posts, and posts, records and badges of people I follow, and check-ins of friends who share them. `scope=gym`: written posts and new records of people with a public profile in my gyms. Both scopes also hold the posts of my gyms (see Gym posts). A friend is someone I follow who follows me back.

Query: `scope`, `limit` (1-50, default 20), `cursor`. A page can hold fewer items than asked for; only `nextCursor: null` means the end.

`kind` is `POST` (`caption`, `photo` or both), `RECORD` (`records` has the lifts), `BADGE` (`badge`), `CHECK_IN` (`gymName`) or `GYM` (written by the gym: show `byGym` in place of `author`). `previousKg` is the weight of the record before, or null for a first record. A record that the gym declined leaves the feed. Errors: `VALIDATION_FAILED` (400).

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
      "caption": null,
      "photo": null,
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
      "byGym": null,
      "likesCount": 0,
      "commentsCount": 0,
      "likedByMe": false,
      "myHype": 0
    }
  ],
  "nextCursor": null
}
```

## GET /users/me/people/search: Find people

Query: `q`, 2 to 60 characters, with or without a leading `@`. Matches part of a name, a username or the name of the gym someone trains at. It finds public profiles in my gyms, public profiles that switched on `isDiscoverable` or joined the city board (`cityBoard`), and people I follow. The exact username finds anyone. People under 18 and blocked people are never found, and phone numbers are never searched. At most 30 results. Errors: `VALIDATION_FAILED` (400).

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
      "caption": null,
      "photo": null,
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
      "byGym": null,
      "likesCount": 0,
      "commentsCount": 0,
      "likedByMe": false,
      "myHype": 0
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

Optional body `{ "level": 1 | 2 | 3 }`: how hard the hype is (holding the button longer). Sending a new level on a post already liked changes it.

**Success response** `200 OK`

```json
{
  "postId": "cd3516fc-357b-45da-a162-da58df306cda",
  "likedByMe": true,
  "likesCount": 1,
  "myHype": 1
}
```

## DELETE /posts/{postId}/like: Take a like back

**Success response** `200 OK`

```json
{
  "postId": "cd3516fc-357b-45da-a162-da58df306cda",
  "likedByMe": false,
  "likesCount": 0,
  "myHype": 0
}
```

## DELETE /posts/{postId}: Delete my post

The comments and the photo go with it. For posts made by the server, the workout, badge or check-in stays.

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

## POST /users/me/uploads: Permission to upload a photo

`purpose` is `POST`, `AVATAR` or `GYM` (a gym photo, see 02-gym-management.md). Send a multipart `POST` to `uploadUrl` with every field as given, plus the photo as `file` (JPG, PNG or WebP, up to 10 MB; scale it down first). That request goes to Cloudinary and carries no token. From its answer, send `public_id`, `version`, `signature`, `width` and `height` with the post or profile photo as shown there. The permission is valid for one hour and one photo. A photo that is not used within a day is deleted. Errors: `TOO_MANY_PHOTOS` (429), `PHOTOS_NOT_AVAILABLE` (503) when the server has no Cloudinary account.

**Request body**

```json
{
  "purpose": "POST"
}
```

**Success response** `201 Created`

```json
{
  "uploadUrl": "https://api.cloudinary.com/v1_1/example/image/upload",
  "fields": {
    "allowed_formats": "jpg,png,webp",
    "overwrite": "false",
    "public_id": "calfit/posts/10bd380f-3c0e-41b0-b354-29c3f2427b1c",
    "timestamp": "1797779246",
    "transformation": "c_limit,h_1600,w_1600",
    "api_key": "123456789012345",
    "signature": "f8a66d1460a480e26b2366f9cd1a7659592ef85a"
  }
}
```

## POST /posts: Write a post

`caption` (up to 500 characters), `photo`, or both. `id` is an optional UUID made by the app: sending the same id again returns the post that was saved, so a retry never posts twice. Followers see it, and if the profile is public so do people at the same gyms and anyone who opens the profile. At most 20 a day. Errors: `VALIDATION_FAILED` (400), `PHOTO_NOT_USABLE` (409) when the photo was not uploaded by this person for a post or was used before, `POST_ID_TAKEN` (409), `TOO_MANY_POSTS` (429).

**Request body**

```json
{
  "id": "251718ea-328e-4420-a65a-76bb236ec3da",
  "caption": "Leg day done",
  "photo": {
    "publicId": "calfit/posts/10bd380f-3c0e-41b0-b354-29c3f2427b1c",
    "version": 1700000000,
    "signature": "a8b4fc341ec3f9a0116627f043643a742901e708",
    "width": 3000,
    "height": 4000
  }
}
```

**Success response** `201 Created`

```json
{
  "postId": "251718ea-328e-4420-a65a-76bb236ec3da",
  "kind": "POST",
  "createdAt": "2026-12-20T15:07:26.846Z",
  "author": {
    "userId": "7ad20278-ddb2-4cda-bee7-892cc6af251d",
    "name": "Aman Gupta",
    "username": "p1aman",
    "avatarUrl": "https://res.cloudinary.com/example/image/upload/c_fill,g_auto,w_256,h_256,f_auto,q_auto/v1700000000/calfit/avatars/03a9dda1-43a9-420c-95c4-38181045b70f"
  },
  "isMine": true,
  "caption": "Leg day done",
  "photo": {
    "url": "https://res.cloudinary.com/example/image/upload/c_limit,w_1080,f_auto,q_auto/v1700000000/calfit/posts/10bd380f-3c0e-41b0-b354-29c3f2427b1c",
    "width": 3000,
    "height": 4000
  },
  "records": [],
  "badge": null,
  "gymName": null,
  "byGym": null,
  "likesCount": 0,
  "commentsCount": 0,
  "likedByMe": false,
  "myHype": 0
}
```

## GET /posts/{postId}: One post

The same shape as in the feed. Errors: `POST_NOT_FOUND` (404).

**Success response** `200 OK`

```json
{
  "postId": "251718ea-328e-4420-a65a-76bb236ec3da",
  "kind": "POST",
  "createdAt": "2026-12-20T15:07:26.846Z",
  "author": {
    "userId": "7ad20278-ddb2-4cda-bee7-892cc6af251d",
    "name": "Aman Gupta",
    "username": "p1aman",
    "avatarUrl": "https://res.cloudinary.com/example/image/upload/c_fill,g_auto,w_256,h_256,f_auto,q_auto/v1700000000/calfit/avatars/03a9dda1-43a9-420c-95c4-38181045b70f"
  },
  "isMine": false,
  "caption": "Leg day done",
  "photo": {
    "url": "https://res.cloudinary.com/example/image/upload/c_limit,w_1080,f_auto,q_auto/v1700000000/calfit/posts/10bd380f-3c0e-41b0-b354-29c3f2427b1c",
    "width": 3000,
    "height": 4000
  },
  "records": [],
  "badge": null,
  "gymName": null,
  "byGym": null,
  "likesCount": 0,
  "commentsCount": 0,
  "likedByMe": false,
  "myHype": 0
}
```

## GET /posts/{postId}/comments: Comments on a post

Oldest first. Comments of people who are blocked in either direction are left out, here and in `commentsCount`. `canDelete` is true for my own comments and for every comment on my own post. Query: `limit` (1-50, default 20), `cursor`.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "commentId": "8d1903dc-1415-4204-b935-ba0b71f56f3c",
      "body": "Looks great!",
      "createdAt": "2026-12-20T15:07:26.895Z",
      "author": {
        "userId": "46d4fb10-94d7-4c07-aedb-6c0b6c3449fc",
        "name": "Priya Sharma",
        "username": "p1priya",
        "avatarUrl": null
      },
      "isMine": true,
      "canDelete": true
    }
  ],
  "nextCursor": null
}
```

## POST /posts/{postId}/comments: Comment on a post

`body` is 1 to 300 characters. The author of the post gets a notification, with a push at most once an hour for each post. At most 200 a day. Errors: `VALIDATION_FAILED` (400), `POST_NOT_FOUND` (404), `TOO_MANY_COMMENTS` (429).

**Request body**

```json
{
  "body": "Looks great!"
}
```

**Success response** `201 Created`

```json
{
  "commentId": "8d1903dc-1415-4204-b935-ba0b71f56f3c",
  "body": "Looks great!",
  "createdAt": "2026-12-20T15:07:26.895Z",
  "author": {
    "userId": "46d4fb10-94d7-4c07-aedb-6c0b6c3449fc",
    "name": "Priya Sharma",
    "username": "p1priya",
    "avatarUrl": null
  },
  "isMine": true,
  "canDelete": true
}
```

## DELETE /comments/{commentId}: Delete a comment

Errors: `COMMENT_NOT_FOUND` (404).

**Success response** `204 No Content`, no body.

## POST /comments/{commentId}/report: Report a comment

Same body as for a person. Errors: `COMMENT_NOT_FOUND` (404).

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

## PUT /users/me/photo: Set my profile photo

A photo uploaded with the purpose `AVATAR`. The photo before it is deleted. Errors: `PHOTO_NOT_USABLE` (409).

**Request body**

```json
{
  "publicId": "calfit/avatars/02f65179-a2c5-4ca0-8c13-69255fdb5d7c",
  "version": 1700000000,
  "signature": "467293a8fb283095a6ee0ce381d39be933d604ac",
  "width": 3000,
  "height": 4000
}
```

**Success response** `200 OK`

```json
{
  "avatarUrl": "https://res.cloudinary.com/example/image/upload/c_fill,g_auto,w_256,h_256,f_auto,q_auto/v1700000000/calfit/avatars/02f65179-a2c5-4ca0-8c13-69255fdb5d7c"
}
```

## DELETE /users/me/photo: Remove my profile photo

**Success response** `200 OK`

```json
{
  "avatarUrl": null
}
```

## POST /gyms/{gymId}/posts: Post as the gym (owner)

The owner posts as the gym from the dashboard. Every active member of the gym sees these posts in both feeds (`kind` `GYM`, with `byGym` set), whatever they follow; nobody else does. Members can hype and comment, but the owner gets no notification for it. They never show on the owner's own profile.

The same body as `POST /posts`. Up to 5 a day per gym; deleting one does not give its slot back. Errors: `GYM_FORBIDDEN` (403) for anyone but the owner, `TOO_MANY_POSTS` (429).

**Success response** `201 Created`

```json
{
  "postId": "0b8f7f5e-9d43-4c47-a0f4-5d39c2a1f7e0",
  "kind": "GYM",
  "createdAt": "2026-12-27T09:12:00.000Z",
  "author": {
    "userId": "6f1d2c1e-3b5a-4f1e-9a7c-2d8e4b6a1c90",
    "name": "Vikram Singh",
    "username": "vikram",
    "avatarUrl": null
  },
  "isMine": true,
  "caption": "New squat racks are in!",
  "photo": null,
  "records": [],
  "badge": null,
  "gymName": "Iron Den",
  "byGym": {
    "gymId": "3c2b1a90-8f7e-4d6c-b5a4-938271605f4e",
    "name": "Iron Den",
    "photoUrl": null
  },
  "likesCount": 0,
  "commentsCount": 0,
  "likedByMe": false,
  "myHype": 0
}
```

## GET /gyms/{gymId}/posts: The gym's posts (owner)

Newest first, paged like the feed: `{ items: Post[], nextCursor }`. Errors: `GYM_FORBIDDEN` (403).

## DELETE /gyms/{gymId}/posts/{postId}: Take down a gym post (owner)

Also one an earlier owner wrote. `204 No Content`, or `POST_NOT_FOUND` (404).
