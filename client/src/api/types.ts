/**
 * Response shapes of the backend, from docs/api/*.md (the OpenAPI file only describes most request bodies).
 * `npm run api:check` compares them with every captured response in the docs.
 */
export type Role = 'OWNER' | 'TRAINER' | 'MEMBER'
export type PlanKind = 'WORKOUT' | 'DIET'
/** YYYY-MM-DD, a calendar day in India. */
export type Day = string
/** ISO 8601 date-time in UTC. */
export type Instant = string

export interface Page<T> { items: T[]; nextCursor: string | null }

// Auth and profile

export interface OtpRequested { expiresInSeconds: number; resendAfterSeconds: number }
export interface PhoneVerified { phoneVerified: true; phoneMasked: string; linkedGyms: number }
export interface GuardianRequested extends OtpRequested { guardianPhoneMasked: string }
export interface Tokens { accessToken: string; refreshToken: string; tokenType: string; expiresIn: number; refreshExpiresAt: Instant }
export interface SignedIn extends Tokens {
  isNewUser: boolean
  user: { id: string; username: string | null; name: string | null; avatarUrl: string | null; phoneVerified: boolean; profileCompleted: boolean }
}
export interface Profile {
  id: string
  username: string | null
  name: string | null
  bio: string | null
  privacy: 'PUBLIC' | 'PRIVATE'
  dateOfBirth: Day | null
  ageGroup: 'MINOR' | 'ADULT' | null
  profileCompleted: boolean
  profileNextStep: 'PROFILE_DETAILS' | 'GUARDIAN_CONSENT' | 'GUARDIAN_VERIFICATION' | 'DONE'
  guardianConsent: { required: boolean; status: 'NOT_REQUIRED' | 'NOT_STARTED' | 'PENDING' | 'VERIFIED'; guardianPhoneMasked: string | null }
}
export interface Membership { gymId: string; gymName: string; role: Role; status: 'INVITED' | 'PENDING' | 'ACTIVE' }
/** phone is optional: null until the person adds and verifies one (Account > Mobile number). */
/** smsAvailable is false while the server sends no text messages: no phone number can be added, and under-18s cannot sign up. */
export interface Me extends Profile { phone: string | null; phoneVerified: boolean; email: string | null; smsAvailable: boolean; avatarUrl: string | null; createdAt: Instant; gyms: Membership[]; platformRole?: 'NONE' | 'MODERATOR' | 'ADMIN' }

// Gyms

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]
export type Timings = Partial<Record<Weekday, [string, string][]>>
export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'GRACE' | 'READ_ONLY'
export interface Subscription {
  status: SubscriptionStatus
  trialEndsAt: Instant
  trialDaysLeft: number | null
  currentPeriodEnd: Instant | null
  graceEndsAt: Instant | null
  pricePerMonth: number
  monthlyMessageLimit: number
}
export interface Gym {
  id: string
  name: string
  description: string | null
  address: string | null
  city: string | null
  state: string | null
  pincode: string | null
  latitude: number
  longitude: number
  checkInRadiusM: number
  timezone: string
  timings: Timings | null
  logoUrl: string | null
  coverUrl: string | null
  /** Added by owners, up to 8. The first is the cover. */
  photos: GymPhoto[]
  isVerified: boolean
  status: 'ACTIVE' | 'SUSPENDED'
  createdAt: Instant
  myRole: Role
  myRoles: Role[]
  // Owners only:
  code?: string
  pendingJoinRequests?: number
  subscription?: Subscription | null
}
export interface GymPhoto { photoId: string; url: string; width: number | null; height: number | null }
export interface GymPreview {
  name: string
  description: string | null
  address: string | null
  city: string | null
  state: string | null
  logoUrl: string | null
  coverUrl: string | null
  photos: GymPhoto[]
  isVerified: boolean
  memberCount: number
  myRoles: Role[]
  myRequest: { status: 'PENDING' | 'ACTIVE' | 'INVITED' | 'REJECTED' | 'REMOVED' } | null
}
export interface Joined { gymId: string; gymName: string; status: 'PENDING' | 'ACTIVE'; autoApproved: boolean }
export interface Accepted { gymId: string; gymName: string; status: 'ACTIVE' }
export interface JoinRequest {
  memberId: string
  requestedAt: Instant
  whatsappConsent: boolean
  user: { id: string; name: string | null; username: string | null; avatarUrl: string | null; phoneMasked: string }
}
export interface JoinDecision { memberId: string; status: 'ACTIVE' | 'REJECTED' }

// Dashboard

export interface Dashboard {
  gymId: string
  date: Day
  month: string
  members: { active: number; invited: number; pendingRequests: number; joinedThisMonth: number; leftThisMonth: number }
  attendance: { today: number; last7Days: { date: Day; count: number }[]; dailyAverage30: number }
  quietMembers: { days: number; count: number }
  fees: {
    collectedThisMonth: number
    overdue: { count: number; outstanding: number }
    dueNext7Days: { count: number; amount: number }
  }
  team: { activeTrainers: number; activePlans: number }
  subscription: Pick<Subscription, 'status' | 'trialEndsAt' | 'currentPeriodEnd' | 'graceEndsAt'> | null
}
export interface QuietMember {
  memberId: string
  userId: string | null
  name: string | null
  username: string | null
  avatarUrl: string | null
  phone: string | null
  lastCheckInDate: Day | null
  joinedOn: Day | null
  daysSince: number | null
}
export interface QuietMembers extends Page<QuietMember> { days: number }
export interface TrendMonth { month: string; joined: number; left: number; collected: number }
export interface Trends { months: TrendMonth[] }

// Members

export type MemberStatus = 'ACTIVE' | 'INVITED' | 'PENDING' | 'REMOVED' | 'REJECTED'
export interface Member {
  memberId: string
  userId: string | null
  status: MemberStatus
  registered: boolean
  name: string | null
  username: string | null
  avatarUrl: string | null
  phone: string | null
  phoneMasked: string | null
  joinedAt: Instant | null
  addedAt: Instant
  whatsappConsent: boolean
}
export interface MemberDetail extends Member { approvedAt: Instant | null; removedAt: Instant | null; whatsappConsentAt: Instant | null }
export interface MemberSummary { active: number; invited: number; pending: number; removed: number }

// CSV imports

export interface ImportRow {
  row: number
  outcome: 'VALID' | 'IMPORTED' | 'INVALID' | 'DUPLICATE' | 'FAILED'
  duplicateOf?: number
  errors?: { field: string | null; code: string; message: string }[]
  memberId?: string
  feeId?: string | null
}
export interface ImportPreview { fileName: string; totalRows: number; counts: { valid: number; invalid: number; duplicate: number }; rows: ImportRow[] }
export interface ImportCounts { created: number; skipped: number; failed: number }
export interface ImportResult { importId: string; fileName: string; status: 'COMPLETED'; totalRows: number; counts: ImportCounts; rows: ImportRow[] }
export interface ImportSummary {
  importId: string
  fileName: string
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED'
  totalRows: number
  importedRows: number
  failedRows: number
  createdAt: Instant
  completedAt: Instant | null
}
export interface ImportDetail extends ImportSummary { uploadedById: string; counts: ImportCounts; rows: ImportRow[] }

// Check-ins and streaks

export interface CheckInQr { gymId: string; token: string; qrPayload: string; issuedAt: Instant; expiresAt: Instant; refreshAfterSeconds: number }
export interface CheckIn {
  checkInId: string
  gymId: string
  date: Day
  checkedInAt: Instant
  source: 'QR' | 'MANUAL'
  distanceM: number | null
  voided: boolean
}
export interface Badge { code: string; name: string; description: string | null; threshold: number }
export interface Streak {
  status: 'NONE' | 'ALIVE' | 'CHECKED_IN_TODAY' | 'BROKEN'
  currentStreak: number
  longestStreak: number
  totalCheckIns: number
  lastCheckInDate: Day | null
  streakStartDate: Day | null
  checkedInToday: boolean
  restDay: { enabled: boolean; pending: boolean; availableFrom: Day | null }
  badges: (Badge & { awardedAt: Instant })[]
  nextBadge: (Badge & { daysToGo: number }) | null
  /** Today's pause or the next one. */
  pause: { startDate: Day; endDate: Day; active: boolean } | null
  pauseDaysLeft: number
}
export interface CheckInResult { checkIn: CheckIn; streak: Streak; newBadges: Badge[] }
export interface VoidResult { checkIn: CheckIn; streak: Streak }
export interface AttendanceEntry {
  checkInId: string
  memberId: string | null
  userId: string
  name: string | null
  username: string | null
  avatarUrl: string | null
  checkedInAt: Instant
  source: 'QR' | 'MANUAL'
  distanceM: number | null
  voided: boolean
  voidedAt: Instant | null
  voidReason: string | null
}
export interface Attendance extends Page<AttendanceEntry> { date: Day }
export interface MyCheckIn { checkInId: string; gymId: string; gymName: string; date: Day; checkedInAt: Instant; source: 'QR' | 'MANUAL'; voided: boolean }
export interface Holiday { id: string; date: Day; reason: string | null }

// Trainers, templates and plans

export interface Trainer {
  trainerId: string
  userId: string | null
  status: 'INVITED' | 'ACTIVE' | 'REMOVED'
  registered: boolean
  name: string | null
  username: string | null
  avatarUrl: string | null
  phone: string | null
  phoneMasked: string | null
  /** Invited by email, or the account's email. Only while ACTIVE or INVITED. */
  email: string | null
  joinedAt: Instant | null
  addedAt: Instant
  removedAt: Instant | null
  /** ACTIVE members, given one by one or through the trainer's groups. */
  assignedMembers: number
}
export interface TrainerAssignment { trainerId: string; memberId: string; assignedAt: Instant; created: boolean }
/** `direct`: given to the trainer one by one. `groups`: the trainer's groups the member is in. */
export interface AssignedMember { memberId: string; userId: string | null; name: string | null; username: string | null; avatarUrl: string | null; assignedAt: Instant; direct: boolean; groups: string[] }
/** A named group of members with one trainer, or none while the owner picks a new one. */
export interface TrainerGroup { groupId: string; name: string; trainer: { trainerId: string; name: string | null; avatarUrl: string | null } | null; memberCount: number; createdAt: Instant }
export interface GroupMember { memberId: string; userId: string | null; name: string | null; username: string | null; avatarUrl: string | null; addedAt: Instant }
export interface Author { userId: string; name: string | null }
export interface Exercise { dayLabel: string; exerciseName: string; sets: number; reps: string; restSeconds: number | null; notes: string | null }
export interface Meal {
  dayLabel: string | null
  mealName: string
  timeOfDay: string | null
  description: string
  calories: number | null
  proteinG: number | null
  carbsG: number | null
  fatG: number | null
}
export interface TemplateSummary {
  templateId: string
  kind: PlanKind
  title: string
  description: string | null
  itemCount: number
  createdBy: Author
  createdAt: Instant
  updatedAt: Instant
}
export interface WorkoutTemplate extends TemplateSummary { exercises: Exercise[] }
export interface DietTemplate extends TemplateSummary { targetCalories: number | null; meals: Meal[] }
export interface PlanAssignment {
  assignmentId: string
  kind: PlanKind
  planId: string
  title: string
  status: 'ACTIVE' | 'ARCHIVED'
  note: string | null
  startDate: Day | null
  endDate: Day | null
  sentAt: Instant
  viewedAt: Instant | null
  assignedBy: Author & { avatarUrl: string | null }
}
export interface PlansSent { assignments: PlanAssignment[] }
export interface MyPlan extends PlanAssignment { gym: { gymId: string; gymName: string } }
export interface MyPlanDetail extends MyPlan {
  plan: { title: string; description: string | null; exercises?: Exercise[]; targetCalories?: number | null; meals?: Meal[] }
}

// Fees

export interface FeePlan { planId: string; name: string; description: string | null; durationDays: number; price: number; isActive: boolean; createdAt: Instant }
export type FeeStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'WAIVED'
export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'OTHER'
export interface Payment {
  paymentId: string
  receiptNo: string
  kind: 'PAYMENT' | 'REVERSAL'
  amount: number
  method: PaymentMethod
  paidAt: Instant
  note: string | null
  reversesReceiptNo: string | null
  reversed: boolean
  recordedById: string
}
export interface FeeBase {
  feeId: string
  plan: { planId: string; name: string } | null
  periodStart: Day
  periodEnd: Day
  dueDate: Day
  amount: number
  amountPaid: number
  balance: number
  waivedAmount: number
  status: FeeStatus
  paidAt: Instant | null
  createdAt: Instant
}
export interface Fee extends FeeBase {
  memberId: string
  member: { name: string | null; avatarUrl: string | null; phone: string | null; phoneMasked: string | null; status: MemberStatus }
}
export interface FeeDetail extends Fee { payments: Payment[] }
export interface MyFee extends FeeBase { payments: Payment[] }
export interface PaymentResult { payment: Payment; fee: FeeDetail }

// Noticeboard and notifications

export interface Broadcast {
  broadcastId: string
  title: string
  body: string
  isPinned: boolean
  pinnedUntil: Instant | null
  recipientsCount: number
  sentAt: Instant
  createdBy: Author
}
export interface NotificationData { gymId?: string; broadcastId?: string; memberId?: string; feeId?: string; liftId?: string; exercise?: string; userId?: string; postId?: string; commentId?: string; buddyId?: string; inviteId?: string; challengeId?: string; kind?: string; ownerId?: string; chatId?: string }
export interface AppNotification {
  id: string
  type: string
  title: string
  body: string | null
  data: NotificationData | null
  gymId: string | null
  readAt: Instant | null
  createdAt: Instant
}
/** What may buzz the phone or arrive by email. The list in the app always has everything. */
export interface NotificationSettings { pushFriends: boolean; pushGym: boolean; pushFees: boolean; pushReminders: boolean; emailFees: boolean; emailGym: boolean; emailFriends: boolean; emailStreaks: boolean; quietHours: boolean }
export interface PushTest { result: 'SENT' | 'NO_DEVICE' | 'NOT_CONFIGURED' | 'FAILED'; devices: number; error: string | null }

// Workouts, records and the leaderboard

export interface LiftSet { reps: number; weightKg: number }
export interface Workout {
  workoutId: string
  gymId: string | null
  loggedOn: Day
  title: string | null
  durationMin: number | null
  totalVolumeKg: number
  setsCount: number
  /** `exercise` is null for one the person named. */
  exercises: { exercise: string | null; name: string; sets: LiftSet[] }[]
  createdAt: Instant
}
export type LiftStatus = 'SELF_REPORTED' | 'PENDING' | 'VERIFIED' | 'REJECTED'
export interface Lift extends LiftSet { liftId: string; exercise: string; name: string; performedOn: Day; status: LiftStatus; canRequestVerification: boolean }
export interface PersonalRecord extends Lift { previous: Lift | null }
export interface WorkoutSaved { workout: Workout; newRecords: PersonalRecord[] }
export interface ExerciseOption { key: string; name: string }
export interface Fitness { totalWorkouts: number; totalVolumeKg: number; weeks: { weekStart: Day; workouts: number; volumeKg: number }[]; records: PersonalRecord[] }
export interface RecordHistory { exercise: string; name: string; timesLogged: number; history: Lift[] }
export interface LeaderboardEntry extends LiftSet { rank: number; userId: string; name: string | null; username: string | null; avatarUrl: string | null; isMe: boolean; performedOn: Day; verified: boolean }
export interface Leaderboard { exercise: string; name: string; verifiedOnly: boolean; items: LeaderboardEntry[]; me: LeaderboardEntry | null }
export interface LiftRequest extends LiftSet { liftId: string; exercise: string; name: string; performedOn: Day; requestedAt: Instant | null; user: { id: string; name: string | null; username: string | null; avatarUrl: string | null } }
export interface LiftReviewed { liftId: string; status: 'VERIFIED' | 'REJECTED' }

// Friends and the feed

export type FollowState = 'NONE' | 'REQUESTED' | 'FOLLOWING'
export interface Relation { isMe: boolean; follow: FollowState; followsMe: boolean; requestedMe: boolean; friends: boolean }
export interface PersonName { userId: string; name: string | null; username: string | null; avatarUrl: string | null }
export interface Person extends PersonName { isPrivate: boolean; relation: Relation }
export interface PostRecord extends LiftSet { exercise: string; name: string; performedOn: Day; verified: boolean; previousKg: number | null }
export interface FeedPost {
  postId: string
  /** POST is one that the person wrote; GYM one that a gym's owner wrote as the gym. The others are made by the server. */
  kind: 'POST' | 'RECORD' | 'BADGE' | 'CHECK_IN' | 'GYM'
  createdAt: Instant
  author: PersonName
  isMine: boolean
  caption: string | null
  photo: Photo | null
  records: PostRecord[]
  badge: { code: string; name: string; threshold: number } | null
  gymName: string | null
  /** Posted by a gym: show the gym in place of the person. */
  byGym: { gymId: string; name: string; photoUrl: string | null } | null
  likesCount: number
  commentsCount: number
  likedByMe: boolean
  /** 0 to 3: how hard I hyped it. */
  myHype: number
}
export interface Photo { url: string; width: number; height: number }
export interface PostComment { commentId: string; body: string; createdAt: Instant; author: PersonName; isMine: boolean; canDelete: boolean }
/** Where and how to send a photo. Every field goes along as it is. */
export interface UploadPermit { uploadUrl: string; fields: Record<string, string> }
export interface Liked { postId: string; likedByMe: boolean; likesCount: number; myHype: number }
/** stats is null when the person does not show them to you. */
export interface PersonProfile extends Person {
  bio: string | null
  followersCount: number
  followingCount: number
  canSeeActivity: boolean
  gyms: { gymId: string; name: string }[]
  stats: { currentStreak: number; longestStreak: number; badges: { code: string; name: string; threshold: number }[]; records: (LiftSet & { exercise: string; name: string; performedOn: Day; verified: boolean })[] } | null
  canCheer: boolean
}
export interface Sharing { shareAchievements: boolean; shareCheckIns: boolean; isDiscoverable: boolean }

// Streaks together and challenges

export interface Buddy {
  buddyId: string
  partner: PersonName
  status: 'NONE' | 'DONE_TODAY' | 'ALIVE' | 'BROKEN'
  current: number
  longest: number
  /** Without a check-in by both today, it ends. */
  endsToday: boolean
  meToday: boolean
  partnerToday: boolean
  since: Instant
}
// Homie circles

export interface CirclePerson { person: PersonName; isMe: boolean; isOwner: boolean; inToday: boolean; checkedInAt: Instant | null; pokedByMe: boolean }
export interface Circle {
  owner: PersonName
  streak: { current: number; longest: number; status: 'NONE' | 'DONE_TODAY' | 'ALIVE' | 'BROKEN' }
  /** The ring: today's check-ins first, in the order they came, then the rest. */
  people: CirclePerson[]
  done: number
  total: number
  complete: boolean
}
export interface CircleInvite { inviteId: string; person: PersonName; sentAt: Instant }
export interface Circles { circle: Circle; invited: CircleInvite[]; incoming: CircleInvite[]; memberOf: Circle[] }

export interface BuddyInvite { inviteId: string; person: PersonName; expiresAt: Instant }
export interface BuddyCode { code: string; expiresAt: Instant }
export interface Buddies { items: Buddy[]; incoming: BuddyInvite[]; outgoing: BuddyInvite[]; code: BuddyCode | null }
export interface ChallengeScore { value: number; text: string }
export interface Challenge {
  challengeId: string
  kind: 'CHECK_INS' | 'LIFT'
  exercise: string | null
  title: string
  days: number
  status: 'PENDING' | 'ACTIVE' | 'DECLINED' | 'CANCELLED' | 'DONE'
  /** I made it. */
  mine: boolean
  opponent: PersonName
  startDate: Day | null
  endDate: Day | null
  daysLeft: number | null
  answerBy: Day | null
  me: ChallengeScore | null
  them: ChallengeScore | null
  result: 'WON' | 'LOST' | 'DRAW' | null
}

// Messages
export interface ChatSummary {
  chatId: string
  kind: 'DIRECT' | 'HOMIES'
  /** DIRECT: the other person. */
  person: PersonName | null
  /** HOMIES: whose circle it is. */
  owner: PersonName | null
  /** HOMIES: up to four faces. */
  people: PersonName[]
  size: number
  last: { text: string; at: Instant; isMine: boolean } | null
  unread: number
}
export interface ChatPhoto {
  /** null for a one-time photo sent to me: open it with view. */
  url: string | null
  width: number
  height: number
  viewOnce: boolean
  expiresAt: Instant | null
  gone: boolean
  /** Mine: someone opened it. Theirs: I opened it. */
  opened: boolean
}
export interface ChatMessage {
  messageId: string
  kind: 'TEXT' | 'PHOTO' | 'VIDEO' | 'SYSTEM'
  sender: PersonName | null
  isMine: boolean
  body: string | null
  photo: ChatPhoto | null
  createdAt: Instant
}
export interface Chats { items: ChatSummary[]; unread: number }
export interface ChatPage { items: ChatMessage[]; hasMore: boolean }

// Stories
export interface StoryRing { person: PersonName; isMe: boolean; count: number; unseen: boolean; latestAt: Instant }
export interface Story {
  storyId: string
  kind: 'PHOTO' | 'VIDEO'
  url: string
  width: number
  height: number
  caption: string | null
  isMine: boolean
  seen: boolean
  /** Mine only. */
  viewCount: number | null
  createdAt: Instant
  expiresAt: Instant
}
export interface PersonStories { person: PersonName; items: Story[] }
export interface StoryViewer { person: PersonName; viewedAt: Instant }

// A gym's community
export interface CommunityPage {
  gym: { gymId: string; name: string; city: string | null }
  memberCount: number
  mutuals: { count: number; people: PersonName[] }
  isAdmin: boolean
  isOwner: boolean
  chat: { allowed: boolean; canWrite: boolean; unread: number }
  notice: { title: string; body: string; at: Instant } | null
  activeChallenges: number
}
export interface CommunityMember { person: PersonName; role: 'OWNER' | 'TRAINER' | 'MEMBER'; streak: number; inToday: boolean; mutual: boolean; isMe: boolean }
export interface CommunityMessage {
  messageId: string
  sender: PersonName | null
  role: 'OWNER' | 'TRAINER' | 'MEMBER' | null
  mutual: boolean
  isMine: boolean
  body: string | null
  createdAt: Instant
}
export interface GroupChallengeRow { person: PersonName; isMe: boolean; value: number; text: string; reached: boolean }
export interface GroupChallenge {
  challengeId: string
  title: string
  scope: 'GYM' | 'FRIENDS'
  gymId: string | null
  gymName: string | null
  kind: 'CHECK_INS' | 'LIFT'
  goal: number | null
  exercise: string | null
  days: number
  startDate: Day
  endDate: Day
  daysLeft: number
  status: 'ACTIVE' | 'DONE'
  creator: PersonName
  mine: boolean
  joined: boolean
  memberCount: number
  board: GroupChallengeRow[]
}

// Aura boards and who may notify me

export type AuraBoardKind = 'STREAK' | 'STRENGTH' | 'VOLUME' | 'CONSISTENCY'
export type AuraScope = 'GYM' | 'CITY' | 'FRIENDS'
export type AuraPeriod = 'WEEK' | 'MONTH' | 'ALL'
export interface AuraRow { rank: number; person: PersonName; isMe: boolean; score: number; text: string; gymName: string | null }
export interface AuraBoard {
  board: AuraBoardKind
  scope: AuraScope
  period: AuraPeriod
  exercise: string
  exerciseName: string
  longest: boolean
  weightClass: boolean
  myClass: string | null
  gymName: string
  city: string | null
  joined: { city: boolean; strength: boolean; volume: boolean }
  needsBodyWeight: boolean
  items: AuraRow[]
  me: AuraRow | null
}
export interface AuraSettings { cityBoard: boolean; strengthBoard: boolean; volumeBoard: boolean; bodyWeightKg: number | null; strengthFormula: 'MEN' | 'WOMEN' | null; weightClass: string | null }
export type AlertMode = 'EVERYONE' | 'CHOSEN' | 'NONE'
export interface AlertChoice { mode: AlertMode; chosen: string[] }
export interface AlertPrefs { people: AlertChoice; communities: AlertChoice }
