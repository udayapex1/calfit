# Workouts, records and the leaderboard

Workout logging, personal records, verification by the gym and the gym leaderboard. General rules, tokens and the error format are in [README.md](README.md).

A **lift** is the best set of one exercise in one workout: the heaviest weight, then the most reps. Records, their history and the leaderboard are all read from lifts. A lift has a status:

| Status | Meaning |
|---|---|
| `SELF_REPORTED` | Only the person says so |
| `PENDING` | The person asked the gym to verify it |
| `VERIFIED` | A trainer or the owner confirmed it |
| `REJECTED` | The gym could not confirm it. It stays in the person's own records and leaves the leaderboard |

Logging works in read-only and suspended gyms, because the log belongs to the person. Verifying does not. The examples were captured on 20 December 2026 with test data.

| Endpoint | Purpose | Access |
|---|---|---|
| `POST /users/me/workouts` | Log a workout | Signed in |
| `GET /users/me/exercises` | Exercises with records | Signed in |
| `GET /users/me/workouts` | My workouts | Signed in |
| `GET /users/me/workouts/{workoutId}` | One workout | Signed in |
| `DELETE /users/me/workouts/{workoutId}` | Delete a workout | Signed in |
| `GET /users/me/fitness` | Totals, weekly volume and records | Signed in |
| `GET /users/me/records/{exercise}` | History of a record | Signed in |
| `POST /users/me/lifts/{liftId}/request-verification` | Ask the gym to verify a lift | Signed in |
| `GET /gyms/{gymId}/lift-requests` | Lifts to verify | Owner, or an active trainer of the gym |
| `POST /gyms/{gymId}/lift-requests/{liftId}/review` | Verify or decline a lift | Owner, or an active trainer of the gym |
| `GET /gyms/{gymId}/leaderboard` | Best lifts of an exercise | Anyone active in the gym |

## POST /users/me/workouts: Log a workout

Each exercise has either `exercise` (a key from `GET /users/me/exercises`) or a `name` of your own, which counts towards volume only. `weightKg: 0` is a bodyweight set and never a record. `loggedOn` is today (India time) by default and at most one year ago. `gymId` is the gym where it was lifted; without one, the lift is on no leaderboard and cannot be verified.

Make `id` in the app. Sending the same `id` again returns the saved workout, so a request can safely be repeated after a timeout.

Limits: 20 exercises, 20 sets each, 1-100 reps, 0-1000 kg with up to 2 decimals, 10 workouts per day.

Errors: `VALIDATION_FAILED` (400), `GYM_NOT_FOUND` (404), `TOO_MANY_WORKOUTS` and `WORKOUT_ID_TAKEN` (409).

**Request body**

```json
{
  "id": "00b489b5-f051-47c8-a1eb-56c238b2b6cc",
  "gymId": "d94b73de-0c73-4e29-88a6-db24de74599e",
  "title": "Leg day",
  "durationMin": 50,
  "exercises": [
    {
      "exercise": "SQUAT",
      "sets": [
        {
          "reps": 8,
          "weightKg": 60
        },
        {
          "reps": 5,
          "weightKg": 80
        }
      ]
    },
    {
      "name": "Walking lunge",
      "sets": [
        {
          "reps": 20,
          "weightKg": 0
        }
      ]
    }
  ]
}
```

**Success response** `201 Created`

```json
{
  "workout": {
    "workoutId": "00b489b5-f051-47c8-a1eb-56c238b2b6cc",
    "gymId": "d94b73de-0c73-4e29-88a6-db24de74599e",
    "loggedOn": "2026-12-20",
    "title": "Leg day",
    "durationMin": 50,
    "totalVolumeKg": 880,
    "setsCount": 3,
    "exercises": [
      {
        "name": "Squat",
        "sets": [
          {
            "reps": 8,
            "weightKg": 60
          },
          {
            "reps": 5,
            "weightKg": 80
          }
        ],
        "exercise": "SQUAT"
      },
      {
        "name": "Walking lunge",
        "sets": [
          {
            "reps": 20,
            "weightKg": 0
          }
        ],
        "exercise": null
      }
    ],
    "createdAt": "2026-12-20T13:21:31.079Z"
  },
  "newRecords": [
    {
      "liftId": "a616634f-9c92-4d75-8434-252c47763766",
      "exercise": "SQUAT",
      "name": "Squat",
      "weightKg": 80,
      "reps": 5,
      "performedOn": "2026-12-20",
      "status": "SELF_REPORTED",
      "canRequestVerification": true,
      "previous": null
    }
  ]
}
```

## GET /users/me/exercises: Exercises with records

The keys never change. New ones can be added.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "key": "BENCH_PRESS",
      "name": "Bench press"
    },
    {
      "key": "SQUAT",
      "name": "Squat"
    },
    {
      "key": "DEADLIFT",
      "name": "Deadlift"
    },
    {
      "key": "OVERHEAD_PRESS",
      "name": "Overhead press"
    },
    {
      "key": "BARBELL_ROW",
      "name": "Barbell row"
    },
    {
      "key": "INCLINE_BENCH_PRESS",
      "name": "Incline bench press"
    },
    {
      "key": "FRONT_SQUAT",
      "name": "Front squat"
    },
    {
      "key": "ROMANIAN_DEADLIFT",
      "name": "Romanian deadlift"
    },
    {
      "key": "HIP_THRUST",
      "name": "Hip thrust"
    },
    {
      "key": "LEG_PRESS",
      "name": "Leg press"
    },
    {
      "key": "LAT_PULLDOWN",
      "name": "Lat pulldown"
    },
    {
      "key": "BICEP_CURL",
      "name": "Bicep curl"
    }
  ]
}
```

## GET /users/me/workouts: My workouts

Newest first. Query: `limit` (1-100, default 30) and `cursor`.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "workoutId": "00b489b5-f051-47c8-a1eb-56c238b2b6cc",
      "gymId": "d94b73de-0c73-4e29-88a6-db24de74599e",
      "loggedOn": "2026-12-20",
      "title": "Leg day",
      "durationMin": 50,
      "totalVolumeKg": 880,
      "setsCount": 3,
      "exercises": [
        {
          "name": "Squat",
          "sets": [
            {
              "reps": 8,
              "weightKg": 60
            },
            {
              "reps": 5,
              "weightKg": 80
            }
          ],
          "exercise": "SQUAT"
        },
        {
          "name": "Walking lunge",
          "sets": [
            {
              "reps": 20,
              "weightKg": 0
            }
          ],
          "exercise": null
        }
      ],
      "createdAt": "2026-12-20T13:21:31.079Z"
    }
  ],
  "nextCursor": "00b489b5-f051-47c8-a1eb-56c238b2b6cc"
}
```

## GET /users/me/workouts/{workoutId}: One workout

Error: `WORKOUT_NOT_FOUND` (404).

**Success response** `200 OK`

```json
{
  "workoutId": "00b489b5-f051-47c8-a1eb-56c238b2b6cc",
  "gymId": "d94b73de-0c73-4e29-88a6-db24de74599e",
  "loggedOn": "2026-12-20",
  "title": "Leg day",
  "durationMin": 50,
  "totalVolumeKg": 880,
  "setsCount": 3,
  "exercises": [
    {
      "name": "Squat",
      "sets": [
        {
          "reps": 8,
          "weightKg": 60
        },
        {
          "reps": 5,
          "weightKg": 80
        }
      ],
      "exercise": "SQUAT"
    },
    {
      "name": "Walking lunge",
      "sets": [
        {
          "reps": 20,
          "weightKg": 0
        }
      ],
      "exercise": null
    }
  ],
  "createdAt": "2026-12-20T13:21:31.079Z"
}
```

## DELETE /users/me/workouts/{workoutId}: Delete a workout

Answers 204. The lifts of the workout go too, so records and leaderboards fall back to the next best. Error: `WORKOUT_NOT_FOUND` (404).

## GET /users/me/fitness: Totals, weekly volume and records

`weeks` holds 8 weeks that start on Monday, oldest first. `previous` is the record that was beaten, or null.

**Success response** `200 OK`

```json
{
  "totalWorkouts": 4,
  "totalVolumeKg": 3292.5,
  "weeks": [
    {
      "weekStart": "2026-10-26",
      "workouts": 0,
      "volumeKg": 0
    },
    {
      "weekStart": "2026-11-02",
      "workouts": 0,
      "volumeKg": 0
    },
    {
      "weekStart": "2026-11-09",
      "workouts": 0,
      "volumeKg": 0
    },
    {
      "weekStart": "2026-11-16",
      "workouts": 1,
      "volumeKg": 750
    },
    {
      "weekStart": "2026-11-23",
      "workouts": 0,
      "volumeKg": 0
    },
    {
      "weekStart": "2026-11-30",
      "workouts": 1,
      "volumeKg": 815
    },
    {
      "weekStart": "2026-12-07",
      "workouts": 1,
      "volumeKg": 847.5
    },
    {
      "weekStart": "2026-12-14",
      "workouts": 1,
      "volumeKg": 880
    }
  ],
  "records": [
    {
      "liftId": "38e21f05-70d9-45cc-b25c-556bf5b632d6",
      "exercise": "BENCH_PRESS",
      "name": "Bench press",
      "weightKg": 57.5,
      "reps": 5,
      "performedOn": "2026-12-11",
      "status": "SELF_REPORTED",
      "canRequestVerification": true,
      "previous": {
        "liftId": "69ca4f91-0451-486a-ae83-c424d20da665",
        "exercise": "BENCH_PRESS",
        "name": "Bench press",
        "weightKg": 55,
        "reps": 5,
        "performedOn": "2026-11-30",
        "status": "SELF_REPORTED",
        "canRequestVerification": true
      }
    },
    {
      "liftId": "a616634f-9c92-4d75-8434-252c47763766",
      "exercise": "SQUAT",
      "name": "Squat",
      "weightKg": 80,
      "reps": 5,
      "performedOn": "2026-12-20",
      "status": "SELF_REPORTED",
      "canRequestVerification": true,
      "previous": null
    }
  ]
}
```

## GET /users/me/records/{exercise}: History of a record

Every time the record went up, newest first.

**Success response** `200 OK`

```json
{
  "exercise": "BENCH_PRESS",
  "name": "Bench press",
  "timesLogged": 3,
  "history": [
    {
      "liftId": "38e21f05-70d9-45cc-b25c-556bf5b632d6",
      "exercise": "BENCH_PRESS",
      "name": "Bench press",
      "weightKg": 57.5,
      "reps": 5,
      "performedOn": "2026-12-11",
      "status": "SELF_REPORTED",
      "canRequestVerification": true
    },
    {
      "liftId": "69ca4f91-0451-486a-ae83-c424d20da665",
      "exercise": "BENCH_PRESS",
      "name": "Bench press",
      "weightKg": 55,
      "reps": 5,
      "performedOn": "2026-11-30",
      "status": "SELF_REPORTED",
      "canRequestVerification": true
    },
    {
      "liftId": "b6b319c0-48af-4085-a5e3-fe48ba776b8d",
      "exercise": "BENCH_PRESS",
      "name": "Bench press",
      "weightKg": 50,
      "reps": 5,
      "performedOn": "2026-11-20",
      "status": "SELF_REPORTED",
      "canRequestVerification": true
    }
  ]
}
```

## POST /users/me/lifts/{liftId}/request-verification: Ask the gym to verify a lift

Asking again while it waits changes nothing. Errors: `LIFT_NOT_FOUND` (404), `LIFT_ALREADY_REVIEWED` and `LIFT_HAS_NO_GYM` (409), `GYM_READ_ONLY` and `GYM_SUSPENDED` (403).

**Success response** `200 OK`

```json
{
  "liftId": "a616634f-9c92-4d75-8434-252c47763766",
  "exercise": "SQUAT",
  "name": "Squat",
  "weightKg": 80,
  "reps": 5,
  "performedOn": "2026-12-20",
  "status": "PENDING",
  "canRequestVerification": false
}
```

## GET /gyms/{gymId}/lift-requests: Lifts to verify

Oldest first, at most 100, without your own. `nextCursor` is always null: the list gets shorter as it is worked through.

**Success response** `200 OK`

```json
{
  "items": [
    {
      "liftId": "a616634f-9c92-4d75-8434-252c47763766",
      "exercise": "SQUAT",
      "name": "Squat",
      "weightKg": 80,
      "reps": 5,
      "performedOn": "2026-12-20",
      "requestedAt": "2026-12-20T13:21:31.174Z",
      "user": {
        "id": "470bec23-a04c-4b41-903b-9b2b36c92e71",
        "name": "Priya Sharma",
        "username": "p1priya",
        "avatarUrl": null
      }
    }
  ],
  "nextCursor": null
}
```

## POST /gyms/{gymId}/lift-requests/{liftId}/review: Verify or decline a lift

Nobody can review their own lift. The first answer counts and is final. The member gets a `LIFT_REVIEWED` notification with `gymId`, `liftId` and `exercise`. Errors: `LIFT_NOT_FOUND` (404), `LIFT_ALREADY_REVIEWED` (409), `GYM_FORBIDDEN`, `GYM_READ_ONLY` and `GYM_SUSPENDED` (403).

**Request body**

```json
{
  "approve": true
}
```

**Success response** `200 OK`

```json
{
  "liftId": "a616634f-9c92-4d75-8434-252c47763766",
  "status": "VERIFIED"
}
```

## GET /gyms/{gymId}/leaderboard: Best lifts of an exercise

Query: `exercise` (required) and `verified=true` for verified lifts only. Shows the best lift each active person made at this gym: heaviest first, then reps; equal lifts share a rank. At most 100 people; `me` is also there when you are further down. Declined lifts do not count. People with a private profile, which includes everyone under 18, are shown only to themselves.

**Success response** `200 OK`

```json
{
  "exercise": "SQUAT",
  "name": "Squat",
  "verifiedOnly": false,
  "items": [
    {
      "rank": 1,
      "userId": "470bec23-a04c-4b41-903b-9b2b36c92e71",
      "name": "Priya Sharma",
      "username": "p1priya",
      "avatarUrl": null,
      "isMe": true,
      "weightKg": 80,
      "reps": 5,
      "performedOn": "2026-12-20",
      "verified": true
    }
  ],
  "me": {
    "rank": 1,
    "userId": "470bec23-a04c-4b41-903b-9b2b36c92e71",
    "name": "Priya Sharma",
    "username": "p1priya",
    "avatarUrl": null,
    "isMe": true,
    "weightKg": 80,
    "reps": 5,
    "performedOn": "2026-12-20",
    "verified": true
  }
}
```
