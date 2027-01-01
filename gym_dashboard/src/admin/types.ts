// What the admin panel routes (/admin/*) return. Instants are ISO strings.
export type PlanStatus = 'TRIAL' | 'ACTIVE' | 'GRACE' | 'READ_ONLY'
export type PayMethod = 'UPI' | 'BANK_TRANSFER' | 'CASH' | 'CARD' | 'OTHER'

export interface Overview {
  users: { total: number; new7Days: number; new30Days: number; suspended: number }
  gyms: { total: number; suspended: number; plans: Record<PlanStatus, number> }
  members: { active: number }
  activity: { checkInsToday: number; posts7Days: number; openReports: number; newDemoRequests: number }
  revenue: { monthlyRecurring: number; collectedThisMonth: number; collectedAllTime: number }
  attention: { gymId: string; name: string; city: string | null; status: PlanStatus; daysLeft: number | null; until: string | null }[]
  last30Days: { date: string; checkIns: number; signups: number }[]
}

export interface AdminGym {
  gymId: string
  name: string
  code: string
  city: string | null
  status: 'ACTIVE' | 'SUSPENDED'
  createdAt: string
  owners: { userId: string; name: string | null; phoneMasked: string | null }[]
  subscription: {
    status: PlanStatus
    trialEndsAt: string
    trialDaysLeft: number | null
    currentPeriodEnd: string | null
    graceEndsAt: string | null
    pricePerMonth: number
  } | null
}
export interface AdminGymDetail extends AdminGym {
  address: string | null
  state: string | null
  pincode: string | null
  members: { active: number; invited: number; pending: number }
  activeTrainers: number
  lastCheckInAt: string | null
}

export interface Invoice {
  id: string
  amount: number
  status: 'PENDING' | 'PAID' | 'FAILED'
  periodStart: string
  periodEnd: string
  method: PayMethod | null
  reference: string | null
  note: string | null
  providerPaymentId: string | null // Cashfree's payment id, for payments made online
  paidAt: string | null
  createdAt: string
}

export interface AuditEntry {
  id: string
  actorId: string | null
  action: string
  entityType: string | null
  entityId: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
  actorName?: string | null
  gymId?: string | null
  gymName?: string | null
}

export interface AdminUser {
  id: string
  name: string | null
  username: string | null
  email: string | null
  avatarUrl: string | null
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED'
  platformRole: 'NONE' | 'MODERATOR' | 'ADMIN'
  createdAt: string
  gyms: { gymId: string; gymName: string; role: 'OWNER' | 'TRAINER' | 'MEMBER'; status: string }[]
}
export interface AdminUserDetail extends AdminUser {
  phoneMasked: string | null
  phoneVerified: boolean
  bio: string | null
  profileCompleted: boolean
  privacy: string
  followersCount: number
  followingCount: number
  postsCount: number
  deletedAt: string | null
  streak: { currentStreak: number; longestStreak: number; totalCheckIns: number; lastCheckInDate: string | null } | null
  lastCheckIn: { at: string; gymName: string } | null
  activeSessions: number
  lastSignIn: { at: string; platform: string | null } | null
  reportsAgainst: number
  reportsFiled: number
}

export interface Person { id: string; name: string | null; username: string | null; bio?: string | null; status?: string }
export interface Report {
  id: string
  targetType: 'POST' | 'COMMENT' | 'USER' | 'MESSAGE'
  targetId: string
  reason: string
  details: string | null
  status: 'OPEN' | 'REVIEWING' | 'ACTIONED' | 'DISMISSED'
  actionTaken: string | null
  reviewedAt: string | null
  createdAt: string
  reporter: Person
  target: ReportPost | ReportComment | Person | null
}
export interface ReportPost { id: string; kind: string; caption: string | null; status: string; createdAt: string; media: { url: string }[]; author: Person }
export interface ReportComment { id: string; postId: string; body: string; status: string; createdAt: string; author: Person }

export interface DemoRequest {
  id: string
  name: string
  gymName: string
  phone: string
  email: string | null
  city: string | null
  members: string | null
  message: string | null
  source: string | null
  status: 'NEW' | 'CONTACTED' | 'CLOSED'
  adminNote: string | null
  contactedAt: string | null
  createdAt: string
}
