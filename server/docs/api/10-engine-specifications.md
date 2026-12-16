# Engine specifications

The exact rules behind check-ins, streaks and CSV imports. The routes are in [04-check-ins-and-streaks.md](04-check-ins-and-streaks.md), [05-holidays-and-rest-days.md](05-holidays-and-rest-days.md) and [03-members-and-csv-imports.md](03-members-and-csv-imports.md).

All days are calendar days in India time (IST).

## Check-in rulebook

A QR check-in runs these checks in order and stops at the first that fails.

| Step | Check | Error |
|---|---|---|
| 1 | The person is an active member of the gym | 404 `GYM_NOT_FOUND` when not in the gym, 404 `MEMBERSHIP_NOT_FOUND` for staff without a member role |
| 2 | The gym is not suspended. A read-only gym is fine | 403 `GYM_SUSPENDED` |
| 3 | The person's profile is complete | 409 `PROFILE_NOT_COMPLETED` |
| 4 | The QR token is genuine and belongs to this gym | 400 `CHECKIN_TOKEN_INVALID` |
| 5 | The QR token is new enough | 400 `CHECKIN_TOKEN_EXPIRED` |
| 6 | `accuracyM` is 100 or less | 400 `CHECKIN_LOCATION_INACCURATE` |
| 7 | The distance to the gym is within its radius | 400 `CHECKIN_TOO_FAR` |
| 8 | The person has no valid check-in today at any gym | 409 `ALREADY_CHECKED_IN_TODAY` |

### QR token

- **Format:** `v1.<window>.<signature>`.
- **Window:** `floor(unix seconds / 60)`. It changes every 60 seconds.
- **Signature:** HMAC-SHA256 of the text `calfit:checkin:v1:<gymId>:<window>`, keyed with the gym's own secret and written as 43 base64url characters. A token of one gym never works at another.
- **QR contents:** `calfit://check-in?gym=<gymId>&t=<token>`. The app sends the `t` value as `token`.
- **Accepted:** the current window and the one before. A token therefore works for 60 to 120 seconds after it is first shown.
- **Clock:** only the server clock counts. A window in the future is invalid.
- The signature is checked before the age, so `CHECKIN_TOKEN_EXPIRED` always refers to a genuine code.

### Location

- The distance is the great-circle distance (haversine) between the phone and the gym, with an earth radius of 6,371,008.8 m, rounded to whole metres.
- A distance equal to the radius is accepted. The radius is 150 m by default and 50 to 500 m per gym.
- The accuracy limit of 100 m is the same for every gym. It is not added to the radius.
- The server stores the distance, never the coordinates.

### Manual check-ins and voids

- The owner can mark an active member present for today only. There is no location check, and `distanceM` is null.
- The owner can void a check-in of today or the 7 days before, with a reason.
- After today's check-in is voided, the person can check in again today.

### Simultaneous requests

Each change locks the person's streak row. A lost race runs again up to 3 times and then answers 409 `CHECKIN_RETRY`. The database also allows only one valid check-in per person per day.

## Streak engine

Each person has one streak across all gyms. It counts check-in days. Holidays and rest days keep it going but add nothing.

### Definitions

- **Excused day:** every gym where the person is an active member on that day has a holiday. A gym counts from the day the person joined. With no gym, no day is excused.
- **Missed day:** a day between two check-ins that is not excused.
- **Rest day:** one missed day that is forgiven.

### What a check-in does

Count the missed days between the last check-in and today:

| Missed days | Rest day free | Result |
|---|---|---|
| First check-in ever | Not relevant | Streak is 1 |
| 0 | Not relevant | Streak + 1 |
| 1 | Yes | Streak + 1, and that day is recorded as the rest day |
| 1 | No | Streak starts again at 1 |
| 2 or more | Not relevant | Streak starts again at 1 |

### Rolling rest-day window

The default is 1 rest day in 7 days. A rest day is free when none was ever used, or when:

`last rest day + 7 days <= the missed day`

For example, after a rest day on 4 November, a missed day on 10 November breaks the streak, and a missed day on 11 November is forgiven.

The rule is in the database table `app_config`, key `streak.rest_day`, as `{"windowDays": 7, "allowed": 1}`. `windowDays` is 1 to 30 and `allowed` is 0 or 1. A missing or invalid value means the default. No route changes it.

### Worked examples

| Days with a check-in | Other facts | Streak after the last one | Why |
|---|---|---|---|
| Mon, Tue, Wed | None | 3 | No missed days |
| Mon, Tue, Thu | None | 3 | Wednesday is the rest day |
| Mon, Tue, Thu, Sat | None | 1 | Friday is missed, and the rest day was used on Wednesday |
| Tue, Fri | None | 1 | Two missed days |
| Tue, Thu | Wednesday is a holiday | 2 | Excused, and the rest day is still free |
| Tue, Fri | Wednesday is a holiday | 2 | Only Thursday is missed; it is the rest day |
| Tue, Thu | Two gyms, and only one has a holiday on Wednesday | 2 | Wednesday is not excused, so it is the rest day |

### What the app shows

`GET /users/me/streak` works out the status when it is called. Today never counts as missed, because there is still time.

| Status | Condition | `currentStreak` |
|---|---|---|
| `NONE` | No check-in yet | 0 |
| `CHECKED_IN_TODAY` | A valid check-in today | The streak |
| `ALIVE` | No missed day since the last check-in, or one that the rest day covers (`restDay.pending` is true) | The streak |
| `BROKEN` | Anything else | 0 |

### Holidays

Owners can only add holidays from today on and remove holidays after today, so a holiday never rewrites the past. See [05-holidays-and-rest-days.md](05-holidays-and-rest-days.md).

### Manual check-ins

A manual check-in counts exactly like a QR check-in. An owner cannot set a streak number directly.

### Void and recalculation

When a check-in is voided, the server:

1. Rebuilds the state just before that day from the stored streak events. If they are incomplete, it replays all earlier check-ins instead.
2. Replays the remaining valid check-ins from that day on with the rules above. A rest day can now cover the voided day.
3. Replaces the INCREMENT, RESET and REST_DAY_USED events from that point and adds a RECALCULATED event.
4. Saves the new current streak, longest streak and total.
5. Removes badges above the new longest streak.

For example, with check-ins on Monday, Tuesday and Wednesday the streak is 3. After Tuesday is voided it is 2, because Tuesday becomes the rest day.

### Badges

Badges are awarded when the current streak reaches 7, 14, 30, 60, 100, 200 and 365 days. Each is awarded once. A broken streak does not remove a badge; only a void can.

## CSV member import

### File

| Rule | Value |
|---|---|
| Form field | `file`, exactly one file |
| Name | Ends with `.csv` |
| MIME type | `text/csv`, `application/vnd.ms-excel` or `text/plain` |
| Size | At most 1,048,576 bytes |
| Rows | 1 to 1,000 member rows. Blank lines do not count |
| Encoding | UTF-8, with or without a byte order mark |
| Format | Comma-separated; values with commas, quotation marks or line breaks go in double quotation marks, and `""` is one quotation mark |

A problem with the file itself answers 4xx and nothing is imported.

### Columns

The first row is the header. Names are matched without regard to case, in any order. Unknown, repeated and empty column names are refused.

| Column | Required | Rules |
|---|---|---|
| `name` | Yes | 2 to 60 characters |
| `phone` | Yes | An Indian mobile number |
| `plan` | No | The name of an existing active fee plan. Case and repeated spaces are ignored. Plans are never created by an import |
| `startDate` | When `plan` is given | 90 days ago to 365 days ahead |
| `dueDate` | No | Needs a plan. 30 days before the start to the last day of the period. Empty means the start date |

Example file:

```csv
name,phone,plan,startDate,dueDate
Neha Gupta,9876543221,Monthly,2026-12-13,2026-12-18
"Khan, Imran",+91 98765-43222,,,
Sameer Joshi,09876543223,monthly,13/12/2026,
```

### Phone numbers

Spaces, hyphens and round brackets are removed. Then one of these must remain, and the 10-digit number must start with 6, 7, 8 or 9:

| Written as | Stored as |
|---|---|
| `9876543210` | `+919876543210` |
| `09876543210` | `+919876543210` |
| `919876543210` | `+919876543210` |
| `+919876543210` | `+919876543210` |

Nothing is guessed. A number that Excel turned into `9.87654E+09` is refused.

### Dates

`YYYY-MM-DD`, `DD/MM/YYYY` and `DD-MM-YYYY` are accepted. `03/04/2026` is always 3 April 2026. American month-first dates are not supported.

### Duplicates and existing members

- **Same number twice in the file:** the first row that passes all checks is imported. Later valid rows are DUPLICATE, and `duplicateOf` gives the first row. An INVALID row never blocks a later one.
- **Already ACTIVE, INVITED or PENDING in the gym:** INVALID with `MEMBER_EXISTS`. An import never changes an existing member.
- **Removed or rejected before:** invited again on the old membership, which keeps its fee history.

### What an import does

1. It checks the whole file again. The preview is not stored.
2. It writes each valid row in its own transaction: the INVITED membership and, when a plan is given, the first fee.
3. A row that fails at this point is FAILED, and the others continue. After an unexpected server error the import stops, answers 500 and is stored as FAILED. Rows imported before that are kept, and the rest are `NOT_PROCESSED`.
4. It stores a report without names or phone numbers.

### Linking to accounts

An imported person is INVITED. No SMS is sent. When someone signs in with that verified number, or an existing user refreshes their token, the membership is connected to the account and becomes ACTIVE. Someone who was removed or rejected before accepts the invitation in the app or joins with the gym code instead. Imported people have not agreed to WhatsApp messages until they do so themselves.
