// Type-checks every captured success response in docs/api/*.md against src/api/types.ts.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const SKIP = /^(GET \/$|GET \/health|POST \/auth\/logout-all|.*\/reminders\/|.*\/internal\/|.*member-imports\/template)/
const TYPES = {
  'GET /users/me/feed': 'Page<FeedPost>',
  'GET /users/me/people/search': '{ items: Person[] }',
  'GET /users/me/people/suggestions': '{ items: Person[] }',
  'GET /users/me/follow-requests': '{ items: Person[] }',
  'POST /users/me/follow-requests/{userId}': 'Person',
  'GET /users/me/blocked': '{ items: PersonName[] }',
  'GET /users/me/sharing': 'Sharing',
  'PATCH /users/me/sharing': 'Sharing',
  'GET /people/{userId}': 'PersonProfile',
  'GET /people/{userId}/posts': 'Page<FeedPost>',
  'GET /people/{userId}/followers': 'Page<Person>',
  'GET /people/{userId}/following': 'Page<Person>',
  'PUT /people/{userId}/follow': 'Person',
  'DELETE /people/{userId}/follow': 'Person',
  'DELETE /people/{userId}/follower': 'Person',
  'POST /people/{userId}/cheer': '{ sent: boolean }',
  'POST /people/{userId}/report': '{ received: boolean }',
  'POST /users/me/uploads': 'UploadPermit',
  'PUT /users/me/photo': '{ avatarUrl: string | null }',
  'DELETE /users/me/photo': '{ avatarUrl: string | null }',
  'POST /posts': 'FeedPost',
  'GET /posts/{postId}': 'FeedPost',
  'GET /posts/{postId}/comments': 'Page<PostComment>',
  'POST /posts/{postId}/comments': 'PostComment',
  'POST /comments/{commentId}/report': '{ received: boolean }',
  'PUT /posts/{postId}/like': 'Liked',
  'DELETE /posts/{postId}/like': 'Liked',
  'POST /posts/{postId}/report': '{ received: boolean }',
  'POST /users/me/workouts': 'WorkoutSaved',
  'GET /users/me/exercises': '{ items: ExerciseOption[] }',
  'GET /users/me/workouts': 'Page<Workout>',
  'GET /users/me/workouts/{workoutId}': 'Workout',
  'GET /users/me/fitness': 'Fitness',
  'GET /users/me/records/{exercise}': 'RecordHistory',
  'POST /users/me/lifts/{liftId}/request-verification': 'Lift',
  'GET /gyms/{gymId}/lift-requests': 'Page<LiftRequest>',
  'POST /gyms/{gymId}/lift-requests/{liftId}/review': 'LiftReviewed',
  'GET /gyms/{gymId}/leaderboard': 'Leaderboard',
  'POST /auth/google': 'SignedIn',
  'POST /auth/phone/otp/request': 'OtpRequested',
  'POST /auth/phone/verify': 'PhoneVerified',
  'GET /auth/me': 'Me',
  'POST /auth/refresh': 'Tokens',
  'GET /users/username-available': '{ username: string; available: boolean }',
  'PUT /users/me/profile': 'Profile',
  'PATCH /users/me/profile': 'Profile',
  'POST /users/me/guardian': 'GuardianRequested',
  'POST /users/me/guardian/verify': 'Profile',
  'POST /gyms': 'Gym',
  'GET /gyms/preview': 'GymPreview',
  'POST /gyms/join': 'Joined',
  'GET /gyms/{gymId}': 'Gym',
  'PATCH /gyms/{gymId}': 'Gym',
  'GET /gyms/{gymId}/join-requests': 'Page<JoinRequest>',
  'POST /gyms/{gymId}/join-requests/{memberId}/approve': 'JoinDecision',
  'POST /gyms/{gymId}/join-requests/{memberId}/reject': 'JoinDecision',
  'GET /gyms/{gymId}/dashboard': 'Dashboard',
  'GET /gyms/{gymId}/dashboard/quiet-members': 'QuietMembers',
  'GET /gyms/{gymId}/dashboard/trends': 'Trends',
  'GET /gyms/{gymId}/members': 'Page<Member>',
  'POST /gyms/{gymId}/members': 'MemberDetail',
  'GET /gyms/{gymId}/members/summary': 'MemberSummary',
  'GET /gyms/{gymId}/members/{memberId}': 'MemberDetail',
  'PUT /gyms/{gymId}/membership/whatsapp-consent': '{ whatsappConsent: boolean }',
  'POST /gyms/{gymId}/membership/accept': 'Accepted',
  'POST /gyms/{gymId}/member-imports/preview': 'ImportPreview',
  'POST /gyms/{gymId}/member-imports': 'ImportResult',
  'GET /gyms/{gymId}/member-imports': 'Page<ImportSummary>',
  'GET /gyms/{gymId}/member-imports/{importId}': 'ImportDetail',
  'GET /gyms/{gymId}/check-in-qr': 'CheckInQr',
  'POST /gyms/{gymId}/check-ins': 'CheckInResult',
  'POST /gyms/{gymId}/members/{memberId}/check-ins': 'CheckInResult',
  'POST /gyms/{gymId}/check-ins/{checkInId}/void': 'VoidResult',
  'GET /gyms/{gymId}/check-ins': 'Attendance',
  'GET /users/me/streak': 'Streak',
  'GET /users/me/check-ins': 'Page<MyCheckIn>',
  'GET /gyms/{gymId}/holidays': '{ items: Holiday[] }',
  'POST /gyms/{gymId}/holidays': 'Holiday',
  'POST /gyms/{gymId}/trainers': 'Trainer',
  'GET /gyms/{gymId}/trainers': 'Page<Trainer>',
  'POST /gyms/{gymId}/trainer-invitation/accept': 'Accepted',
  'PUT /gyms/{gymId}/trainers/{trainerId}/members/{memberId}': 'TrainerAssignment',
  'GET /gyms/{gymId}/trainers/{trainerId}/members': 'Page<AssignedMember>',
  'POST /gyms/{gymId}/workout-templates': 'WorkoutTemplate',
  'GET /gyms/{gymId}/workout-templates': 'Page<TemplateSummary>',
  'GET /gyms/{gymId}/workout-templates/{templateId}': 'WorkoutTemplate',
  'PUT /gyms/{gymId}/workout-templates/{templateId}': 'WorkoutTemplate',
  'POST /gyms/{gymId}/diet-templates': 'DietTemplate',
  'GET /gyms/{gymId}/diet-templates': 'Page<TemplateSummary>',
  'GET /gyms/{gymId}/diet-templates/{templateId}': 'DietTemplate',
  'PUT /gyms/{gymId}/diet-templates/{templateId}': 'DietTemplate',
  'POST /gyms/{gymId}/members/{memberId}/plans': 'PlansSent',
  'GET /gyms/{gymId}/members/{memberId}/plans': 'Page<PlanAssignment>',
  'POST /gyms/{gymId}/plan-assignments/{assignmentId}/archive': 'PlanAssignment',
  'GET /users/me/plans': 'Page<MyPlan>',
  'GET /users/me/plans/{assignmentId}': 'MyPlanDetail',
  'GET /gyms/{gymId}/plans': '{ items: FeePlan[] }',
  'POST /gyms/{gymId}/plans': 'FeePlan',
  'PATCH /gyms/{gymId}/plans/{planId}': 'FeePlan',
  'POST /gyms/{gymId}/members/{memberId}/fees': 'FeeDetail',
  'GET /gyms/{gymId}/fees': 'Page<Fee>',
  'GET /gyms/{gymId}/fees/{feeId}': 'FeeDetail',
  'POST /gyms/{gymId}/fees/{feeId}/payments': 'PaymentResult',
  'POST /gyms/{gymId}/fees/{feeId}/payments/{paymentId}/reverse': 'PaymentResult',
  'POST /gyms/{gymId}/fees/{feeId}/waive': 'FeeDetail',
  'GET /gyms/{gymId}/membership/fees': '{ items: MyFee[] }',
  'POST /gyms/{gymId}/broadcasts': 'Broadcast',
  'GET /gyms/{gymId}/broadcasts': 'Page<Broadcast>',
  'POST /gyms/{gymId}/broadcasts/{broadcastId}/unpin': 'Broadcast',
  'GET /users/me/notifications': 'Page<AppNotification>',
  'PATCH /users/me/notifications/{notificationId}/read': '{ updated: boolean }',
  'GET /users/me/notification-settings': 'NotificationSettings',
  'PATCH /users/me/notification-settings': 'NotificationSettings',
  'POST /users/me/device-tokens': '{ registered: true }',
  'DELETE /users/me/device-tokens': '{ removed: boolean }',
}

const names = [...new Set(Object.values(TYPES).join(' ').match(/\b[A-Z]\w+/g))]
const lines = [`import type { ${names.join(', ')} } from '../src/api/types.ts'`]
let samples = 0
const missing = []
for (const file of readdirSync('docs/api').filter((f) => /^(0[1-8]|1[12])/.test(f))) {
  for (const section of readFileSync(`docs/api/${file}`, 'utf8').split(/^## /m).slice(1)) {
    const route = /^((?:GET|POST|PUT|PATCH|DELETE) \S+):/.exec(section)?.[1]
    if (!route || SKIP.test(route)) continue
    for (const m of section.matchAll(/\*\*Success response[^\n]*`20[01] [^\n]*\n\n```json\n([\s\S]*?)\n```/g)) {
      const type = TYPES[route]
      if (!type) { missing.push(route); continue }
      lines.push(`// ${route}`, `export const s${++samples}: ${type} = ${m[1]}`)
    }
  }
}
mkdirSync('.contract', { recursive: true })
writeFileSync('.contract/samples.ts', lines.join('\n'))
if (missing.length) { console.error('No type for:', missing); process.exit(1) }
try {
  execFileSync('npx', ['tsc', '--noEmit', '--strict', '--skipLibCheck', '--allowImportingTsExtensions', '--ignoreConfig', '--target', 'es2022', '--module', 'esnext', '--moduleResolution', 'bundler', '.contract/samples.ts'], { stdio: 'inherit' })
} catch { process.exit(1) }
console.log(`${samples} captured responses match the app's types.`)
