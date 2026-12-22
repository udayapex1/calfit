# CALFIT API

Versioned REST API for the CALFIT gym management app. Default local base URL: `http://localhost:3000/api/v1`. The interactive OpenAPI/Swagger page is available at `/api/docs` outside production.

## Conventions

- Protected routes use `Authorization: Bearer <accessToken>`. Google sign-in, gym preview/join, and invitation acceptance are public; most other routes require authentication and role or gym membership checks.
- Send JSON with `Content-Type: application/json` unless the route accepts a file upload. IDs in paths are resource identifiers such as `gymId`, `memberId`, and `feeId`.
- Dates and date-only values are interpreted with the API's India time boundaries. Paginated collection endpoints return cursors where documented in their controller descriptions.
- Validation errors use the API's standard exception response. Check each route's implementation/schema for exact body fields, query options, and response shape. Swagger includes the generated request and response details.

## Health and root

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Root/status response |
| GET | `/health` | API and database reachability |

## Authentication and user profile

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/google` | Sign in or register with a Google ID token |
| POST | `/auth/phone/otp/request` | Send a phone verification OTP (optional; signed in, no phone yet) |
| POST | `/auth/phone/verify` | Verify the phone; links gym invitations made for it |
| POST | `/auth/refresh` | Refresh access token |
| POST | `/auth/logout` | Revoke current session |
| POST | `/auth/logout-all` | Revoke all sessions |
| GET | `/auth/me` | Current authenticated user |
| GET | `/users/username-available` | Check username availability |
| PUT | `/users/me/profile` | Create/replace own profile |
| PATCH | `/users/me/profile` | Update own profile fields |
| POST | `/users/me/guardian` | Add guardian details |
| POST | `/users/me/guardian/verify` | Verify guardian consent |
| DELETE | `/users/me` | Delete the account for good (`confirm: "DELETE"`, `closeGyms`) |
| GET | `/users/me/plans` | List own plans across gyms |
| GET | `/users/me/plans/:assignmentId` | Get a plan in full |
| GET | `/users/me/streak` | Own check-in streak |
| POST | `/users/me/streak/pause` | Pause my streak, 1 to 7 days (7 a month) |
| DELETE | `/users/me/streak/pause` | End my pause |
| GET | `/users/me/buddies` | My streaks together, invites and code |
| POST | `/users/me/buddies/code` | New 6-digit code (24 hours) |
| POST | `/users/me/buddies/join` | Start a streak together with a code |
| POST | `/users/me/buddies/invites` | Invite a friend (push and email) |
| POST | `/users/me/buddies/invites/{inviteId}` | Accept or decline an invite |
| DELETE | `/users/me/buddies/invites/{inviteId}` | Cancel my invite |
| DELETE | `/users/me/buddies/{buddyId}` | End a streak together |
| GET | `/users/me/challenges` | My challenges |
| POST | `/users/me/challenges` | Challenge a friend |
| POST | `/users/me/challenges/{challengeId}` | Accept or decline a challenge |
| DELETE | `/users/me/challenges/{challengeId}` | Cancel my challenge |
| GET | `/users/me/check-ins` | Own check-in history |
| GET | `/users/me/notifications` | Own notifications, newest first (`limit`, `cursor`) |
| PATCH | `/users/me/notifications/:notificationId/read` | Mark a notification as read |
| GET | `/users/me/notification-settings` | What reaches me |
| PATCH | `/users/me/notification-settings` | Change what reaches me |
| POST | `/users/me/notification-settings/test` | Send me a test notification and report what happened |
| POST | `/users/me/device-tokens` | Register an Expo push token (`token`, `platform`) |
| DELETE | `/users/me/device-tokens` | Remove an Expo push token; call before logout |

## Internal admin

Answers 404 unless `ADMIN_API_KEY` is configured. Send the key in the `x-admin-api-key` header.

| Method | Path | Purpose |
|---|---|---|
| GET | `/internal/admin/gyms` | List gyms (`q`, `status`, `subscriptionStatus`, `limit`, `cursor`) |
| GET | `/internal/admin/gyms/:gymId` | One gym with owners, member counts and last check-in |
| GET | `/internal/admin/gyms/:gymId/audit-log` | Gym audit log, newest first (`limit`, `cursor`) |
| PATCH | `/internal/admin/gyms/:gymId/status` | Suspend or reactivate (`status`: `ACTIVE` or `SUSPENDED`, and `reason`) |
| PATCH | `/internal/admin/gyms/:gymId/subscription` | Set `status` (`TRIAL`, `ACTIVE`, `READ_ONLY`) and/or `trialEndsAt` |
| GET | `/internal/admin/reports` | What people reported in the app (`status`, `limit`, `cursor`) |
| PATCH | `/internal/admin/reports/:reportId` | Answer a report (`action`: `DISMISS`, `REMOVE_POST` or `SUSPEND_USER`) |
| PATCH | `/internal/admin/users/:userId/status` | Suspend or reactivate a person (`status`, `reason`) |

## Gyms and membership

| Method | Path | Purpose |
|---|---|---|
| POST | `/gyms` | Create a gym |
| GET | `/gyms/preview` | Preview a gym/join code |
| POST | `/gyms/join` | Request to join a gym |
| GET | `/gyms/:gymId` | Get gym details |
| PATCH | `/gyms/:gymId` | Update gym details |
| GET | `/gyms/:gymId/join-requests` | List join requests |
| POST | `/gyms/:gymId/join-requests/:memberId/approve` | Approve join request |
| POST | `/gyms/:gymId/join-requests/:memberId/reject` | Reject join request |
| GET | `/gyms/:gymId/holidays` | List gym holidays |
| POST | `/gyms/:gymId/holidays` | Add gym holiday |
| DELETE | `/gyms/:gymId/holidays/:holidayId` | Remove gym holiday |
| GET | `/gyms/:gymId/members` | List members |
| GET | `/gyms/:gymId/members/summary` | Member counts by status |
| GET | `/gyms/:gymId/members/:memberId` | Get member details |
| POST | `/gyms/:gymId/members` | Add a member |
| DELETE | `/gyms/:gymId/members/:memberId` | Remove a member |
| PUT | `/gyms/:gymId/membership/whatsapp-consent` | Update WhatsApp consent |
| POST | `/gyms/:gymId/membership/accept` | Accept membership invitation |

## Trainers and check-ins

| Method | Path | Purpose |
|---|---|---|
| POST | `/gyms/:gymId/trainers` | Invite/add trainer |
| GET | `/gyms/:gymId/trainers` | List trainers |
| DELETE | `/gyms/:gymId/trainers/:trainerId` | Remove trainer |
| POST | `/gyms/:gymId/trainer-invitation/accept` | Accept trainer invitation |
| PUT | `/gyms/:gymId/trainers/:trainerId/members/:memberId` | Assign member to trainer |
| DELETE | `/gyms/:gymId/trainers/:trainerId/members/:memberId` | Unassign member |
| GET | `/gyms/:gymId/trainers/:trainerId/members` | List trainer's members |
| GET | `/gyms/:gymId/check-in-qr` | Get gym check-in QR data |
| POST | `/gyms/:gymId/check-ins` | Check in using QR/code |
| POST | `/gyms/:gymId/members/:memberId/check-ins` | Record member check-in |
| POST | `/gyms/:gymId/check-ins/:checkInId/void` | Void a check-in |
| GET | `/gyms/:gymId/check-ins` | List gym check-ins |

## Fees and reminders

| Method | Path | Purpose |
|---|---|---|
| GET | `/gyms/:gymId/plans` | List fee plans |
| POST | `/gyms/:gymId/plans` | Create fee plan |
| PATCH | `/gyms/:gymId/plans/:planId` | Update fee plan |
| POST | `/gyms/:gymId/members/:memberId/fees` | Create member fee |
| GET | `/gyms/:gymId/fees` | List fees |
| GET | `/gyms/:gymId/fees/:feeId` | Get fee details |
| POST | `/gyms/:gymId/fees/:feeId/payments` | Record payment |
| POST | `/gyms/:gymId/fees/:feeId/payments/:paymentId/reverse` | Reverse payment |
| POST | `/gyms/:gymId/fees/:feeId/waive` | Waive fee balance |
| GET | `/gyms/:gymId/membership/fees` | Member's own fee information |
| GET | `/gyms/:gymId/reminders/settings` | Read reminder settings |
| PATCH | `/gyms/:gymId/reminders/settings` | Update reminder settings |
| POST | `/gyms/:gymId/reminders/enable` | Enable reminders |
| POST | `/gyms/:gymId/reminders/disable` | Disable reminders |
| GET | `/gyms/:gymId/reminders/history` | Reminder activity history |
| GET | `/gyms/:gymId/reminders/preview` | Preview upcoming reminders |

## Plans and templates

| Method | Path | Purpose |
|---|---|---|
| POST | `/gyms/:gymId/workout-templates` | Create workout template |
| GET | `/gyms/:gymId/workout-templates` | List workout templates |
| GET | `/gyms/:gymId/workout-templates/:templateId` | Get workout template |
| PUT | `/gyms/:gymId/workout-templates/:templateId` | Replace workout template |
| DELETE | `/gyms/:gymId/workout-templates/:templateId` | Delete workout template |
| POST | `/gyms/:gymId/diet-templates` | Create diet template |
| GET | `/gyms/:gymId/diet-templates` | List diet templates |
| GET | `/gyms/:gymId/diet-templates/:templateId` | Get diet template |
| PUT | `/gyms/:gymId/diet-templates/:templateId` | Replace diet template |
| DELETE | `/gyms/:gymId/diet-templates/:templateId` | Delete diet template |
| POST | `/gyms/:gymId/members/:memberId/plans` | Assign plan to member |
| GET | `/gyms/:gymId/members/:memberId/plans` | List member plan history |
| POST | `/gyms/:gymId/plan-assignments/:assignmentId/archive` | Archive assigned plan |

## Workouts, records, and leaderboard

| Method | Path | Purpose |
|---|---|---|
| GET | `/users/me/exercises` | Exercises with records and a leaderboard |
| POST | `/users/me/workouts` | Log a workout |
| GET | `/users/me/workouts` | List my workouts |
| GET | `/users/me/workouts/:workoutId` | Get one workout |
| DELETE | `/users/me/workouts/:workoutId` | Delete a workout and its lifts |
| GET | `/users/me/fitness` | Totals, weekly volume and current records |
| GET | `/users/me/records/:exercise` | History of one record |
| POST | `/users/me/lifts/:liftId/request-verification` | Ask the gym to verify a lift |
| GET | `/gyms/:gymId/leaderboard` | Best lifts of one exercise in a gym |
| GET | `/gyms/:gymId/lift-requests` | Lifts waiting for a trainer or the owner |
| POST | `/gyms/:gymId/lift-requests/:liftId/review` | Verify or decline a lift |

## Friends and activity feed

| Method | Path | Purpose |
|---|---|---|
| GET | `/users/me/feed` | Activity feed |
| GET | `/users/me/people/search` | Find people |
| GET | `/users/me/people/suggestions` | People at my gyms |
| GET | `/users/me/follow-requests` | Follow requests |
| POST | `/users/me/follow-requests/:userId` | Answer a follow request |
| GET | `/users/me/blocked` | People I blocked |
| GET | `/users/me/sharing` | What I share |
| PATCH | `/users/me/sharing` | Change what I share |
| GET | `/people/:userId` | A profile |
| GET | `/people/:userId/posts` | Activity of one person |
| GET | `/people/:userId/followers` | Followers |
| GET | `/people/:userId/following` | Following |
| PUT | `/people/:userId/follow` | Follow |
| DELETE | `/people/:userId/follow` | Stop following |
| DELETE | `/people/:userId/follower` | Remove a follower |
| POST | `/people/:userId/cheer` | Cheer a friend |
| PUT | `/people/:userId/block` | Block |
| DELETE | `/people/:userId/block` | Unblock |
| POST | `/people/:userId/report` | Report a person |
| PUT | `/posts/:postId/like` | Like a post |
| DELETE | `/posts/:postId/like` | Take a like back |
| DELETE | `/posts/:postId` | Delete my post |
| POST | `/posts/:postId/report` | Report a post |
| POST | `/users/me/uploads` | Permission to upload a photo |
| POST | `/posts` | Write a post |
| GET | `/posts/:postId` | One post |
| GET | `/posts/:postId/comments` | Comments on a post |
| POST | `/posts/:postId/comments` | Comment on a post |
| DELETE | `/comments/:commentId` | Delete a comment |
| POST | `/comments/:commentId/report` | Report a comment |
| PUT | `/users/me/photo` | Set my profile photo |
| DELETE | `/users/me/photo` | Remove my profile photo |

## Dashboard, broadcasts, and imports

| Method | Path | Purpose |
|---|---|---|
| GET | `/gyms/:gymId/dashboard` | Gym dashboard summary |
| GET | `/gyms/:gymId/dashboard/quiet-members` | Members with low activity |
| GET | `/gyms/:gymId/dashboard/trends` | Gym activity trends |
| POST | `/gyms/:gymId/broadcasts` | Create broadcast |
| GET | `/gyms/:gymId/broadcasts` | List broadcasts |
| POST | `/gyms/:gymId/broadcasts/:broadcastId/unpin` | Unpin broadcast |
| DELETE | `/gyms/:gymId/broadcasts/:broadcastId` | Delete broadcast |
| GET | `/gyms/:gymId/member-imports/template` | Download import template |
| POST | `/gyms/:gymId/member-imports/preview` | Preview member import |
| POST | `/gyms/:gymId/member-imports` | Import members |
| GET | `/gyms/:gymId/member-imports` | List import history |
| GET | `/gyms/:gymId/member-imports/:importId` | Get import and row results |

## Response codes

Successful responses use standard `2xx` status codes; delete operations that have no response body use `204 No Content`. Errors include validation failures (`400`), unauthenticated requests (`401`), insufficient permissions (`403`), missing resources (`404`), and state/conflict errors (`409`). Exact status and payload depend on the route.

For exact schemas, enums, query parameters, and response models, run the app in development and open `http://localhost:3000/api/docs`.
