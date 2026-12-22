// A small in-memory stand-in for the backend, for developing screens without it. Not part of the app.
//   npm run mock        then sign in with a test account (Expo Go). Adding a phone number is optional; the code is 123456
// Test accounts named after these numbers are those people, already verified: 9000000001 owner, 9000000002 trainer,
// 9000000003 member, 9000000005 owner of an expired gym. Any other name is a new person without a phone; adding
// 9000000004 (Account > Add your mobile number) picks up a trainer invitation.
import { createServer } from "node:http";
import { randomBytes, randomUUID as uuid } from "node:crypto";

const IST = 5.5 * 3600e3;
const iso = (t = Date.now()) => new Date(t).toISOString();
const today = () => iso(Date.now() + IST).slice(0, 10);
const add = (d, n) => iso(Date.parse(d) + n * 864e5).slice(0, 10);
const at = (d, hm = "07:10") => iso(Date.parse(`${d}T${hm}:00Z`) - IST);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
class Fail extends Error {
  constructor(status, code, message, details) {
    super(message ?? code);
    Object.assign(this, { status, code, details });
  }
}
const mask = (p) => `${p.slice(0, 3)}******${p.slice(-4)}`;

const db = {
  users: [],
  sessions: new Map(),
  used: new Set(),
  gyms: [],
  ms: [],
  checkins: [],
  holidays: [],
  plans: [],
  fees: [],
  templates: [],
  assigned: [],
  sent: [],
  casts: [],
  notes: [],
  imports: [],
  workouts: [],
  lifts: [],
  follows: [],
  blocks: [],
  cheers: new Set(),
  posts: [],
  comments: [],
  receipt: 0,
};
const user = (phone, name, username, dob = "1995-04-12") => {
  const u = {
    id: uuid(),
    googleSub: null,
    email: null,
    phone,
    name,
    username,
    bio: null,
    privacy: "PUBLIC",
    dob: name ? dob : null,
    guardian: null,
    createdAt: iso(),
  };
  db.users.push(u);
  return u;
};
const gym = (name, over = {}) => {
  const g = {
    id: uuid(),
    name,
    description: "Strength floor, cardio deck and group classes.",
    address: "12 AB Road, Vijay Nagar",
    city: "Indore",
    state: "Madhya Pradesh",
    pincode: "452010",
    latitude: 22.7533,
    longitude: 75.8937,
    checkInRadiusM: 150,
    timezone: "Asia/Kolkata",
    timings: Object.fromEntries(
      ["mon", "tue", "wed", "thu", "fri", "sat"].map((d) => [
        d,
        [
          ["06:00", "11:00"],
          ["16:00", "22:00"],
        ],
      ]),
    ),
    logoUrl: null,
    coverUrl: null,
    photos: [],
    isVerified: false,
    status: "ACTIVE",
    createdAt: iso(),
    code: "ABC234",
    sub: { status: "TRIAL", trialEndsAt: iso(Date.now() + 40 * 864e5) },
    ...over,
  };
  db.gyms.push(g);
  return g;
};
const join = (g, u, role, status = "ACTIVE", over = {}) => {
  const m = {
    id: uuid(),
    gymId: g.id,
    userId: u.id ?? null,
    phone: u.phone,
    typed: u.name,
    role,
    status,
    addedAt: at(add(today(), -90)),
    joinedAt: status === "ACTIVE" ? at(add(today(), -80)) : null,
    removedAt: null,
    whatsapp: false,
    ...over,
  };
  db.ms.push(m);
  return m;
};
const check = (m, d, source = "QR") => {
  const c = {
    id: uuid(),
    gymId: m.gymId,
    userId: m.userId,
    memberId: m.id,
    date: d,
    at: at(d, `0${1 + (db.checkins.length % 8)}:1${db.checkins.length % 10}`),
    source,
    distanceM: source === "QR" ? 12 + (db.checkins.length % 60) : null,
    voided: null,
  };
  db.checkins.push(c);
  return c;
};

// Seed
const owner = user("+919000000001", "Rahul Verma", "rahul.v"),
  coach = user("+919000000002", "Asha Nair", "asha.fit"),
  mem = user("+919000000003", "Priya Sharma", "priya_s");
const expired = user("+919000000005", "Karan Mehta", "karan.m");
const g1 = gym("Iron House"),
  g2 = gym("Old Town Fitness", {
    code: "XYZ789",
    sub: { status: "TRIAL", trialEndsAt: iso(Date.now() - 864e5) },
  });
join(g1, owner, "OWNER");
join(g2, expired, "OWNER");
const mCoach = join(g1, coach, "TRAINER"),
  mPriya = join(g1, mem, "MEMBER");
join(g2, mem, "MEMBER");
join(g2, coach, "TRAINER");
const names = [
  "Aman Gupta",
  "Neha Joshi",
  "Imran Khan",
  "Sana Qureshi",
  "Vikram Rao",
  "Divya Patel",
  "Rohit Jain",
  "Meera Iyer",
  "Arjun Singh",
  "Kavya Reddy",
  "Farhan Ali",
  "Ishita Bose",
];
const many = names.map((n, i) =>
  join(
    g1,
    user(`+9198765432${10 + i}`, n, n.toLowerCase().replace(" ", ".")),
    "MEMBER",
  ),
);
join(g1, { phone: "+919811111111", name: "Sameer Joshi" }, "MEMBER", "INVITED");
join(g1, user("+919822222222", "Tara Dutt", "tara.d"), "MEMBER", "PENDING");
join(g1, { phone: "+919000000004", name: "New Trainer" }, "TRAINER", "INVITED");
for (const n of [12, 11, 10, 9, 8, 6, 5, 3, 2, 1])
  check(mPriya, add(today(), -n));
many.forEach((m, i) => {
  for (let n = 0; n < 14; n++)
    if ((i * 7 + n * 3) % 5 < 3 && i < 8)
      check(m, add(today(), -n), i % 4 ? "QR" : "MANUAL");
});
db.holidays.push(
  { id: uuid(), gymId: g1.id, date: add(today(), -4), reason: "Maintenance" },
  { id: uuid(), gymId: g2.id, date: add(today(), -4), reason: null },
  { id: uuid(), gymId: g1.id, date: add(today(), 12), reason: "Christmas" },
);
const plan = (name, durationDays, price) => {
  const p = {
    planId: uuid(),
    gymId: g1.id,
    name,
    description: null,
    durationDays,
    price,
    isActive: true,
    createdAt: iso(),
  };
  db.plans.push(p);
  return p;
};
const monthly = plan("Monthly", 30, 1200);
plan("Quarterly", 90, 3200);
plan("Annual", 365, 10500);
const fee = (m, p, start, due, amount) => {
  const f = {
    id: uuid(),
    gymId: m.gymId,
    m,
    p,
    start,
    end: add(start, p.durationDays - 1),
    due,
    amount,
    waived: 0,
    isWaived: false,
    entries: [],
    createdAt: iso(),
  };
  db.fees.push(f);
  return f;
};
const pay = (f, amount, method, paidAt, note = null, extra = {}) => {
  const e = {
    paymentId: uuid(),
    receiptNo: `${extra.kind === "REVERSAL" ? "X" : "R"}-${String(++db.receipt).padStart(6, "0")}`,
    kind: "PAYMENT",
    amount,
    method,
    paidAt,
    note,
    reversesReceiptNo: null,
    reversed: false,
    recordedById: owner.id,
    ...extra,
  };
  f.entries.push(e);
  return e;
};
pay(
  fee(mPriya, monthly, add(today(), -48), add(today(), -48), 1200),
  1200,
  "UPI",
  at(add(today(), -47)),
);
pay(
  fee(mPriya, monthly, add(today(), -18), add(today(), 2), 1200),
  600,
  "CASH",
  at(add(today(), -10)),
);
many.slice(0, 7).forEach((m, i) => {
  const f = fee(
    m,
    monthly,
    add(today(), -10 - i),
    add(today(), i < 3 ? -3 - i : i),
    1200,
  );
  if (i > 4) pay(f, 1200, "UPI", at(add(today(), -i)));
});
const tpl = (kind, title, by, body) => {
  const t = {
    templateId: uuid(),
    gymId: g1.id,
    kind,
    title,
    description: null,
    createdBy: { userId: by.id, name: by.name },
    createdAt: iso(),
    updatedAt: iso(),
    ...body,
  };
  db.templates.push(t);
  return t;
};
const ex = (
  dayLabel,
  exerciseName,
  sets,
  reps,
  restSeconds = 90,
  notes = null,
) => ({ dayLabel, exerciseName, sets, reps, restSeconds, notes });
const w1 = tpl("WORKOUT", "Beginner full body", coach, {
  description: "Three days a week, with a day of rest between.",
  exercises: [
    ex("Day 1", "Goblet squat", 3, "10-12"),
    ex(
      "Day 1",
      "Bench press",
      3,
      "8-10",
      120,
      "Keep your shoulder blades back.",
    ),
    ex("Day 1", "Lat pulldown", 3, "10"),
    ex("Day 2", "Romanian deadlift", 3, "8-10", 120),
    ex("Day 2", "Overhead press", 3, "8"),
  ],
});
tpl("WORKOUT", "Push day", owner, {
  exercises: [ex("Day 1", "Bench press", 4, "6-8", 150)],
});
const meal = (
  mealName,
  timeOfDay,
  description,
  calories,
  proteinG,
  carbsG,
  fatG,
) => ({
  dayLabel: null,
  mealName,
  timeOfDay,
  description,
  calories,
  proteinG,
  carbsG,
  fatG,
});
const d1 = tpl("DIET", "Lean veg", coach, {
  targetCalories: 1800,
  meals: [
    meal(
      "Breakfast",
      "08:00",
      "Oats with milk, banana and peanuts",
      420,
      18,
      58,
      13,
    ),
    meal("Lunch", "13:00", "Dal, 2 roti, paneer and salad", 610, 32, 70, 21),
    meal("Dinner", "20:00", "Curd rice and vegetables", 480, 16, 72, 12),
  ],
});
db.assigned.push(
  { trainer: mCoach.id, member: mPriya.id, at: iso() },
  { trainer: mCoach.id, member: many[0].id, at: iso() },
);
const send = (m, t, by, over = {}) => {
  const a = {
    assignmentId: uuid(),
    kind: t.kind,
    planId: uuid(),
    title: t.title,
    status: "ACTIVE",
    note: null,
    startDate: null,
    endDate: null,
    sentAt: iso(),
    viewedAt: null,
    assignedBy: { userId: by.id, name: by.name, avatarUrl: by.avatarUrl ?? null },
    m,
    copy: structuredClone(t),
    ...over,
  };
  db.sent.unshift(a);
  return a;
};
send(mPriya, w1, coach, {
  note: "Start light. Message me after the first week.",
  startDate: add(today(), -5),
  endDate: add(today(), 25),
  sentAt: at(add(today(), -5)),
});
send(mPriya, d1, coach, { sentAt: at(add(today(), -5)) });
const cast = (title, body, pinned, days = 0) => {
  const b = {
    broadcastId: uuid(),
    gymId: g1.id,
    title,
    body,
    pinnedUntil: pinned ? at(add(today(), 5), "00:00") : null,
    recipientsCount: 15,
    sentAt: iso(Date.now() - days * 864e5 - 36e5),
    createdBy: { userId: owner.id, name: owner.name },
  };
  db.casts.unshift(b);
  return b;
};
const note = (u, type, title, body, data) =>
  db.notes.unshift({
    id: uuid(),
    userId: u.id,
    type,
    title,
    body,
    data,
    gymId: data.gymId,
    readAt: null,
    createdAt: iso(Date.now() - 2 * 36e5),
  });
cast(
  "New rowing machines",
  "Two new rowers are on the cardio deck. Ask Asha for a quick intro.",
  false,
  3,
);
cast(
  "Closed on Christmas",
  "We are closed on 25 December.\nYour streak is safe.",
  true,
);
note(mem, "BROADCAST", "Closed on Christmas", "We are closed on 25 December.", {
  gymId: g1.id,
  broadcastId: db.casts[0].broadcastId,
});
note(
  mem,
  "NEW_PLAN",
  "New plan assigned",
  "Your workout and diet plans are ready.",
  { gymId: g1.id, memberId: mPriya.id },
);

// Views
const BADGE_NAMES = { 3: "Warm Up", 7: "First Week", 14: "Two Weeks", 30: "One Month", 60: "Iron Habit", 100: "Century", 200: "Unstoppable", 365: "One Year", 500: "Legend" };
const BADGES = [3, 7, 14, 30, 60, 100, 200, 365, 500].map((n) => ({
  code: `STREAK_${n}`,
  name: BADGE_NAMES[n],
  description: `Checked in ${n} days in a row`,
  threshold: n,
}));
function streak(userId) {
  const days = [
    ...new Set(
      db.checkins
        .filter((c) => c.userId === userId && !c.voided)
        .map((c) => c.date),
    ),
  ].sort();
  const gyms = db.ms
    .filter(
      (m) =>
        m.userId === userId && m.role === "MEMBER" && m.status === "ACTIVE",
    )
    .map((m) => m.gymId);
  const excused = (d) =>
    gyms.length > 0 &&
    gyms.every((g) => db.holidays.some((h) => h.gymId === g && h.date === d));
  const missed = (a, b) =>
    Array.from({ length: Math.max(0, gap(a, b) - 1) }, (_, i) =>
      add(a, i + 1),
    ).filter((d) => !excused(d));
  let cur = 0,
    best = 0,
    start = null,
    last = null,
    rest = null;
  const awarded = new Map();
  for (const d of days) {
    const miss = last ? missed(last, d) : [];
    if (
      !last ||
      miss.length > 1 ||
      (miss.length === 1 && rest && add(rest, 7) > miss[0])
    ) {
      cur = 1;
      start = d;
    } else {
      cur++;
      if (miss.length) rest = miss[0];
    }
    last = d;
    best = Math.max(best, cur);
    const b = BADGES.find((x) => x.threshold === cur);
    if (b && !awarded.has(b.code))
      awarded.set(b.code, { ...b, awardedAt: at(d) });
  }
  const miss = last ? missed(last, today()) : [];
  const free = miss.length === 1 && (!rest || add(rest, 7) <= miss[0]);
  const status = !last
    ? "NONE"
    : last === today()
      ? "CHECKED_IN_TODAY"
      : !miss.length || free
        ? "ALIVE"
        : "BROKEN";
  const alive = status === "ALIVE" || status === "CHECKED_IN_TODAY",
    n = alive ? cur : 0,
    next = BADGES.find((b) => b.threshold > n && !awarded.has(b.code));
  return {
    status,
    currentStreak: n,
    longestStreak: best,
    totalCheckIns: days.length,
    lastCheckInDate: last,
    streakStartDate: alive ? start : null,
    checkedInToday: last === today(),
    restDay: {
      enabled: true,
      pending: free,
      availableFrom: rest && add(rest, 7) > today() ? add(rest, 7) : null,
    },
    badges: [...awarded.values()],
    nextBadge: next ? { ...next, daysToGo: next.threshold - n } : null,
    pause: null,
    pauseDaysLeft: 7,
  };
}
const readOnly = (g) =>
  g.sub.status === "READ_ONLY" ||
  (g.sub.status === "TRIAL" && Date.parse(g.sub.trialEndsAt) < Date.now());
const subView = (g) => ({
  status: readOnly(g) ? "READ_ONLY" : g.sub.status,
  trialEndsAt: g.sub.trialEndsAt,
  trialDaysLeft:
    !readOnly(g) && g.sub.status === "TRIAL"
      ? Math.ceil((Date.parse(g.sub.trialEndsAt) - Date.now()) / 864e5)
      : null,
  currentPeriodEnd: null,
  graceEndsAt: null,
  pricePerMonth: 499,
  monthlyMessageLimit: 1000,
});
const gymView = (g, roles) => {
  const { sub, code, ...rest } = g;
  const role = ["OWNER", "TRAINER", "MEMBER"].find((r) => roles.includes(r));
  return {
    ...rest,
    myRole: role,
    myRoles: roles,
    ...(role === "OWNER"
      ? {
          code,
          pendingJoinRequests: db.ms.filter(
            (m) => m.gymId === g.id && m.status === "PENDING",
          ).length,
          subscription: subView(g),
        }
      : {}),
  };
};
const age = (d) => Math.floor(gap(d, today()) / 365.25);
const profile = (u) => {
  const minor = u.dob ? age(u.dob) < 18 : false,
    v = u.guardian?.ok;
  const step = !u.dob
      ? "PROFILE_DETAILS"
    : minor && !v
      ? u.guardian
        ? "GUARDIAN_VERIFICATION"
        : "GUARDIAN_CONSENT"
      : "DONE";
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    bio: u.bio,
    privacy: minor ? "PRIVATE" : u.privacy,
    dateOfBirth: u.dob,
    ageGroup: u.dob ? (minor ? "MINOR" : "ADULT") : null,
    profileCompleted: step === "DONE",
    profileNextStep: step,
    guardianConsent: {
      required: minor,
      status: !minor
        ? "NOT_REQUIRED"
        : v
          ? "VERIFIED"
          : u.guardian
            ? "PENDING"
            : "NOT_STARTED",
      guardianPhoneMasked: u.guardian ? mask(u.guardian.phone) : null,
    },
  };
};
const who = (m) => db.users.find((u) => u.id === m.userId);
const memberView = (m, full) => {
  const u = who(m),
    open = ["ACTIVE", "INVITED"].includes(m.status);
  return {
    memberId: m.id,
    userId: m.userId,
    status: m.status,
    registered: !!u,
    name: u?.name ?? m.typed,
    username: u?.username ?? null,
    avatarUrl: null,
    phone: open ? m.phone : null,
    phoneMasked: mask(m.phone),
    joinedAt: m.joinedAt,
    addedAt: m.addedAt,
    whatsappConsent: m.whatsapp,
    ...(full
      ? {
          approvedAt: m.joinedAt,
          removedAt: m.removedAt,
          whatsappConsentAt: null,
        }
      : {}),
  };
};
const trainerView = (m) => ({
  trainerId: m.id,
  userId: m.userId,
  status: m.status,
  registered: !!m.userId,
  name: who(m)?.name ?? m.typed,
  username: who(m)?.username ?? null,
  avatarUrl: null,
  phone: m.phone,
  phoneMasked: mask(m.phone),
  joinedAt: m.joinedAt,
  addedAt: m.addedAt,
  removedAt: m.removedAt,
  assignedMembers: db.assigned.filter((a) => a.trainer === m.id).length,
});
const feeView = (f, full, mine) => {
  const paid = f.entries.reduce((a, e) => a + e.amount, 0),
    balance = f.isWaived ? 0 : f.amount - paid;
  return {
    feeId: f.id,
    plan: { planId: f.p.planId, name: f.p.name },
    periodStart: f.start,
    periodEnd: f.end,
    dueDate: f.due,
    amount: f.amount,
    amountPaid: paid,
    balance,
    waivedAmount: f.waived,
    status: f.isWaived
      ? "WAIVED"
      : balance <= 0
        ? "PAID"
        : f.due < today()
          ? "OVERDUE"
          : paid > 0
            ? "PARTIAL"
            : "PENDING",
    paidAt: balance <= 0 && paid ? f.entries.at(-1).paidAt : null,
    createdAt: f.createdAt,
    ...(mine
      ? {}
      : {
          memberId: f.m.id,
          member: {
            name: who(f.m)?.name ?? f.m.typed,
            avatarUrl: null,
            phone: f.m.phone,
            phoneMasked: mask(f.m.phone),
            status: f.m.status,
          },
        }),
    ...(full ? { payments: f.entries } : {}),
  };
};
const tplView = (t, full) => {
  const { gymId, exercises, meals, targetCalories = null, ...rest } = t;
  return {
    ...rest,
    itemCount: (exercises ?? meals).length,
    ...(full ? (exercises ? { exercises } : { targetCalories, meals }) : {}),
  };
};
const sentView = ({ m, copy, ...a }) => a;
const myPlan = (a) => ({
  ...sentView(a),
  gym: {
    gymId: a.m.gymId,
    gymName: db.gyms.find((g) => g.id === a.m.gymId).name,
  },
});
const castView = ({ gymId, ...b }) => ({ ...b, isPinned: !!b.pinnedUntil });
const ciView = (c) => ({
  checkInId: c.id,
  gymId: c.gymId,
  date: c.date,
  checkedInAt: c.at,
  source: c.source,
  distanceM: c.distanceM,
  voided: !!c.voided,
});
const page = (items, q, view = (x) => x) => {
  const limit = Number(q.get("limit") ?? 50),
    from = Number(q.get("cursor") ?? 0);
  return {
    items: items.slice(from, from + limit).map(view),
    nextCursor: from + limit < items.length ? String(from + limit) : null,
  };
};
const tokens = (u) => {
  const t = {
    accessToken: randomBytes(12).toString("hex"),
    refreshToken: randomBytes(16).toString("hex"),
    tokenType: "Bearer",
    expiresIn: Number(process.env.TOKEN_SECONDS ?? 900),
    refreshExpiresAt: iso(Date.now() + 30 * 864e5),
  };
  db.sessions.set(t.accessToken, {
    u,
    refresh: t.refreshToken,
    exp: Date.now() + t.expiresIn * 1000,
  });
  link(u);
  return t;
};
// Memberships prepared for a verified number join that person's account.
const link = (u) => {
  let n = 0;
  if (u.phone)
    for (const m of db.ms)
      if (!m.userId && m.phone === u.phone) {
        m.userId = u.id;
        n++;
        if (m.role === "MEMBER") {
          m.status = "ACTIVE";
          m.joinedAt = iso();
        }
      }
  return n;
};
// The sub of an ID token. Test tokens are "fake-google:<name>[:<email>]"; a real Google token (from a development
// build) is read without checking its signature, which only the real backend does.
const googleIdentity = (idToken) => {
  const fake = /^fake-google:([A-Za-z0-9_-]{1,64})(?::(\S+))?$/.exec(idToken ?? "");
  if (fake) return { sub: fake[1], email: fake[2] ?? null };
  try {
    const p = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString());
    if (p.sub) return { sub: p.sub, email: p.email ?? null };
  } catch {}
  return null;
};

// Routes
const routes = [];
const on = (method, path, fn, o = {}) =>
  routes.push({
    method,
    re: new RegExp(`^/api/v1${path.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`),
    fn,
    ...o,
  });
const open = { open: true },
  staff = { roles: ["OWNER", "TRAINER"] },
  own = { roles: ["OWNER"] },
  all = { roles: ["OWNER", "TRAINER", "MEMBER"] },
  w = (o) => ({ ...o, write: true });
const find = (list, f, code) =>
  list.find(f) ??
  (() => {
    throw new Fail(
      404,
      code,
      `${code[0]}${code.slice(1).toLowerCase().replaceAll("_", " ")}.`,
    );
  })();

on(
  "POST",
  "/auth/google",
  ({ body }) => {
    if (body.acceptedTerms !== true)
      throw new Fail(400, "VALIDATION_FAILED", "Validation failed", [
        { field: "acceptedTerms", message: "You must accept the Terms and Privacy Policy" },
      ]);
    const id = googleIdentity(body.idToken);
    if (!id) throw new Fail(401, "GOOGLE_TOKEN_INVALID", "Google sign-in failed. Please try again.");
    let u = db.users.find((x) => x.googleSub === id.sub);
    // A test account named after a seeded number is that person.
    u ??= db.users.find((x) => !x.googleSub && /^\d{10}$/.test(id.sub) && x.phone === `+91${id.sub}`);
    const isNewUser = !u;
    u ??= user(null, null, null);
    u.googleSub = id.sub;
    u.email = id.email ?? u.email;
    return {
      ...tokens(u),
      isNewUser,
      user: {
        id: u.id,
        username: u.username,
        name: u.name,
        avatarUrl: null,
        phoneVerified: !!u.phone,
        profileCompleted: profile(u).profileCompleted,
      },
    };
  },
  open,
);
const claimable = (me, phone) => {
  if (me.phone) throw new Fail(409, "PHONE_ALREADY_VERIFIED", "Your phone number is already verified.");
  if (db.users.some((x) => x !== me && x.phone === phone))
    throw new Fail(409, "PHONE_ALREADY_IN_USE", "This phone number belongs to another account.");
};
on(
  "POST",
  "/auth/phone/otp/request",
  ({ me, body }) => {
    claimable(me, body.phone);
    return { expiresInSeconds: 300, resendAfterSeconds: 30 };
  },
);
on(
  "POST",
  "/auth/phone/verify",
  ({ me, body }) => {
    claimable(me, body.phone);
    if (body.code !== "123456") throw new Fail(400, "OTP_INVALID", "The code is incorrect.");
    me.phone = body.phone;
    return { phoneVerified: true, phoneMasked: mask(body.phone), linkedGyms: link(me) };
  },
);
on(
  "POST",
  "/auth/refresh",
  ({ body }) => {
    if (db.used.has(body.refreshToken))
      throw new Fail(
        401,
        "REFRESH_TOKEN_REUSED",
        "Your session was ended for security reasons. Please sign in again.",
      );
    const s = [...db.sessions].find(([, x]) => x.refresh === body.refreshToken);
    if (!s)
      throw new Fail(
        401,
        "REFRESH_TOKEN_INVALID",
        "Invalid refresh token. Please sign in again.",
      );
    db.used.add(body.refreshToken);
    db.sessions.delete(s[0]);
    return tokens(s[1].u);
  },
  open,
);
on(
  "POST",
  "/auth/logout",
  ({ body }) => {
    for (const [k, s] of db.sessions)
      if (s.refresh === body.refreshToken) db.sessions.delete(k);
  },
  open,
);
on("POST", "/auth/logout-all", ({ me }) => {
  let n = 0;
  for (const [k, s] of db.sessions)
    if (s.u === me) {
      db.sessions.delete(k);
      n++;
    }
  return { revokedSessions: n };
});
on("GET", "/auth/me", ({ me }) => ({
  ...profile(me),
  phone: me.phone,
  phoneVerified: !!me.phone,
  email: me.email,
  // Set SMS=off to try the app as with OTP_PROVIDER=disabled on the backend.
  smsAvailable: process.env.SMS !== "off",
  avatarUrl: me.avatarUrl ?? null,
  createdAt: me.createdAt,
  gyms: db.ms
    .filter(
      (m) =>
        m.userId === me.id &&
        ["INVITED", "PENDING", "ACTIVE"].includes(m.status),
    )
    .map((m) => ({
      gymId: m.gymId,
      gymName: db.gyms.find((g) => g.id === m.gymId).name,
      role: m.role,
      status: m.status,
    })),
}));
on("GET", "/users/username-available", ({ q, me }) => ({
  username: q.get("username"),
  available: !db.users.some(
    (u) => u !== me && u.username === q.get("username"),
  ),
}));
on("PUT", "/users/me/profile", ({ me, body }) => {
  Object.assign(me, {
    name: body.name,
    username: body.username,
    dob: body.dateOfBirth,
    bio: body.bio || null,
  });
  return profile(me);
});
on("PATCH", "/users/me/profile", ({ me, body }) => {
  Object.assign(me, body);
  return profile(me);
});
on("POST", "/users/me/guardian", ({ me, body }) => {
  me.guardian = { phone: body.guardianPhone };
  return {
    guardianPhoneMasked: mask(body.guardianPhone),
    expiresInSeconds: 300,
    resendAfterSeconds: 30,
  };
});
on("POST", "/users/me/guardian/verify", ({ me, body }) => {
  if (body.code !== "123456")
    throw new Fail(400, "OTP_INVALID", "The code is incorrect.");
  me.guardian.ok = true;
  return profile(me);
});
on("POST", "/gyms", ({ me, body }) => {
  const g = gym(body.name, {
    description: null,
    address: null,
    state: null,
    pincode: null,
    timings: null,
    ...body,
    code: "NEW" + Math.random().toString(36).slice(2, 5).toUpperCase(),
  });
  join(g, me, "OWNER");
  return [201, gymView(g, ["OWNER"])];
});
on("GET", "/gyms/preview", ({ q, me }) => {
  const g = find(db.gyms, (x) => x.code === q.get("code"), "GYM_NOT_FOUND"),
    mine = db.ms.filter((m) => m.gymId === g.id && m.userId === me.id),
    r = mine.find((m) => m.role === "MEMBER");
  return {
    name: g.name,
    description: g.description,
    address: g.address,
    city: g.city,
    state: g.state,
    logoUrl: null,
    coverUrl: null,
    photos: g.photos ?? [],
    isVerified: false,
    memberCount: db.ms.filter(
      (m) => m.gymId === g.id && m.role === "MEMBER" && m.status === "ACTIVE",
    ).length,
    myRoles: mine.filter((m) => m.status === "ACTIVE").map((m) => m.role),
    myRequest: r ? { status: r.status } : null,
  };
});
on("POST", "/gyms/join", ({ me, body }) => {
  const g = find(db.gyms, (x) => x.code === body.code, "GYM_NOT_FOUND");
  if (readOnly(g)) throw new Fail(403, "GYM_READ_ONLY");
  const auto = db.ms.some(
    (m) => m.gymId === g.id && m.userId === me.id && m.role === "OWNER",
  );
  join(g, me, "MEMBER", auto ? "ACTIVE" : "PENDING", {
    addedAt: iso(),
    joinedAt: auto ? iso() : null,
  });
  return {
    gymId: g.id,
    gymName: g.name,
    status: auto ? "ACTIVE" : "PENDING",
    autoApproved: auto,
  };
});
on("GET", "/gyms/:gymId", ({ g, roles }) => gymView(g, roles), all);
on(
  "PATCH",
  "/gyms/:gymId",
  ({ g, roles, body }) => {
    Object.assign(g, body);
    return gymView(g, roles);
  },
  w(own),
);
on(
  "GET",
  "/gyms/:gymId/join-requests",
  ({ g, q }) =>
    page(
      db.ms.filter((m) => m.gymId === g.id && m.status === "PENDING"),
      q,
      (m) => ({
        memberId: m.id,
        requestedAt: m.addedAt,
        whatsappConsent: m.whatsapp,
        user: {
          id: m.userId,
          name: who(m).name,
          username: who(m).username,
          avatarUrl: null,
          phoneMasked: mask(m.phone),
        },
      }),
    ),
  own,
);
for (const [verb, status] of [
  ["approve", "ACTIVE"],
  ["reject", "REJECTED"],
])
  on(
    "POST",
    `/gyms/:gymId/join-requests/:id/${verb}`,
    ({ p }) => {
      const m = find(
        db.ms,
        (x) => x.id === p.id && x.status === "PENDING",
        "JOIN_REQUEST_NOT_FOUND",
      );
      m.status = status;
      if (status === "ACTIVE") m.joinedAt = iso();
      return { memberId: m.id, status };
    },
    w(own),
  );
on(
  "GET",
  "/gyms/:gymId/dashboard",
  ({ g }) => {
    const ms = db.ms.filter((m) => m.gymId === g.id && m.role === "MEMBER"),
      n = (s) => ms.filter((m) => m.status === s).length,
      ci = db.checkins.filter((c) => c.gymId === g.id && !c.voided),
      fs = db.fees.filter((f) => f.gymId === g.id).map((f) => feeView(f)),
      month = today().slice(0, 7),
      over = fs.filter((f) => f.status === "OVERDUE"),
      next = fs.filter(
        (f) =>
          f.balance > 0 && f.dueDate >= today() && f.dueDate <= add(today(), 6),
      );
    return {
      gymId: g.id,
      date: today(),
      month,
      members: {
        active: n("ACTIVE"),
        invited: n("INVITED"),
        pendingRequests: n("PENDING"),
        joinedThisMonth: 3,
        leftThisMonth: 1,
      },
      attendance: {
        today: ci.filter((c) => c.date === today()).length,
        last7Days: Array.from({ length: 7 }, (_, i) => add(today(), i - 6)).map(
          (date) => ({ date, count: ci.filter((c) => c.date === date).length }),
        ),
        dailyAverage30: Math.round(ci.length / 3) / 10,
      },
      quietMembers: { days: 7, count: quiet(g, 7).length },
      fees: {
        collectedThisMonth: db.fees
          .filter((f) => f.gymId === g.id)
          .flatMap((f) => f.entries)
          .filter((e) => e.paidAt.startsWith(month))
          .reduce((a, e) => a + e.amount, 0),
        overdue: {
          count: over.length,
          outstanding: over.reduce((a, f) => a + f.balance, 0),
        },
        dueNext7Days: {
          count: next.length,
          amount: next.reduce((a, f) => a + f.balance, 0),
        },
      },
      team: {
        activeTrainers: db.ms.filter(
          (m) =>
            m.gymId === g.id && m.role === "TRAINER" && m.status === "ACTIVE",
        ).length,
        activePlans: db.sent.filter((a) => a.status === "ACTIVE").length,
      },
      subscription: (({
        status,
        trialEndsAt,
        currentPeriodEnd,
        graceEndsAt,
      }) => ({ status, trialEndsAt, currentPeriodEnd, graceEndsAt }))(
        subView(g),
      ),
    };
  },
  own,
);
const quiet = (g, days) =>
  db.ms
    .filter(
      (m) => m.gymId === g.id && m.role === "MEMBER" && m.status === "ACTIVE",
    )
    .map((m) => {
      const last =
          db.checkins
            .filter((c) => c.memberId === m.id && !c.voided)
            .map((c) => c.date)
            .sort()
            .at(-1) ?? null,
        joinedOn = m.joinedAt.slice(0, 10);
      return {
        memberId: m.id,
        userId: m.userId,
        name: who(m)?.name,
        username: who(m)?.username,
        avatarUrl: null,
        phone: m.phone,
        lastCheckInDate: last,
        joinedOn,
        daysSince: gap(last ?? joinedOn, today()),
      };
    })
    .filter((m) => m.daysSince >= days)
    .sort((a, b) => b.daysSince - a.daysSince);
on(
  "GET",
  "/gyms/:gymId/dashboard/quiet-members",
  ({ g, q }) => ({
    days: Number(q.get("days") ?? 7),
    ...page(quiet(g, Number(q.get("days") ?? 7)), q),
  }),
  own,
);
on(
  "GET",
  "/gyms/:gymId/dashboard/trends",
  ({ q }) => {
    const n = Number(q.get("months") ?? 6);
    return {
      months: Array.from({ length: n }, (_, i) => {
        const d = new Date(`${today().slice(0, 7)}-01T00:00:00Z`);
        d.setUTCMonth(d.getUTCMonth() - n + 1 + i);
        return {
          month: d.toISOString().slice(0, 7),
          joined: (i * 5) % 9,
          left: (i * 3) % 4,
          collected: 8000 + ((i * 7919) % 13000),
        };
      }),
    };
  },
  own,
);
on(
  "GET",
  "/gyms/:gymId/members",
  ({ g, q }) => {
    const s = q.get("status"),
      t = (q.get("q") ?? "").toLowerCase();
    const list = db.ms
      .filter(
        (m) =>
          m.gymId === g.id &&
          m.role === "MEMBER" &&
          (s ? m.status === s : ["ACTIVE", "INVITED"].includes(m.status)),
      )
      .filter(
        (m) =>
          !t ||
          `${who(m)?.name ?? m.typed} ${m.phone}`.toLowerCase().includes(t),
      );
    list.sort((a, b) =>
      q.get("sort") === "joinDate"
        ? (b.joinedAt ?? "").localeCompare(a.joinedAt ?? "")
        : (who(a)?.name ?? a.typed).localeCompare(who(b)?.name ?? b.typed),
    );
    return page(list, q, (m) => memberView(m));
  },
  own,
);
on(
  "POST",
  "/gyms/:gymId/members",
  ({ g, body }) => {
    if (
      db.ms.some(
        (m) =>
          m.gymId === g.id &&
          m.role === "MEMBER" &&
          m.phone === body.phone &&
          m.status !== "REMOVED",
      )
    )
      throw new Fail(
        409,
        "MEMBER_EXISTS",
        "This phone number is already in your member list or has a pending request.",
      );
    return [
      201,
      memberView(join(g, body, "MEMBER", "INVITED", { addedAt: iso() }), true),
    ];
  },
  w(own),
);
on(
  "GET",
  "/gyms/:gymId/members/summary",
  ({ g }) =>
    Object.fromEntries(
      ["active", "invited", "pending", "removed"].map((s) => [
        s,
        db.ms.filter(
          (m) =>
            m.gymId === g.id &&
            m.role === "MEMBER" &&
            m.status === s.toUpperCase(),
        ).length,
      ]),
    ),
  own,
);
const mem1 = (g, id) =>
  find(
    db.ms,
    (m) => m.gymId === g.id && m.id === id && m.role === "MEMBER",
    "MEMBER_NOT_FOUND",
  );
on(
  "GET",
  "/gyms/:gymId/members/:id",
  ({ g, p }) => memberView(mem1(g, p.id), true),
  own,
);
on(
  "DELETE",
  "/gyms/:gymId/members/:id",
  ({ g, p }) => {
    const m = mem1(g, p.id);
    m.status = "REMOVED";
    m.removedAt = iso();
  },
  w(own),
);
on("PUT", "/gyms/:gymId/membership/whatsapp-consent", ({ body }) => body, all);
const accept =
  (role) =>
  ({ me, p }) => {
    const m = find(
      db.ms,
      (x) =>
        x.gymId === p.gymId &&
        x.userId === me.id &&
        x.role === role &&
        x.status === "INVITED",
      "INVITATION_NOT_FOUND",
    );
    m.status = "ACTIVE";
    m.joinedAt = iso();
    return {
      gymId: m.gymId,
      gymName: db.gyms.find((g) => g.id === m.gymId).name,
      status: "ACTIVE",
    };
  };
on("POST", "/gyms/:gymId/membership/accept", accept("MEMBER"));
on("POST", "/gyms/:gymId/trainer-invitation/accept", accept("TRAINER"));
on(
  "GET",
  "/gyms/:gymId/member-imports/template",
  () => "﻿name,phone,plan,startDate,dueDate\n",
  own,
);
const parse = (raw, g) => {
  const name = /filename="([^"]+)"/.exec(raw)?.[1];
  if (!name)
    throw new Fail(
      400,
      "IMPORT_FILE_REQUIRED",
      'Upload one CSV file in the form field "file".',
    );
  if (!/Content-Type: text\/csv/i.test(raw))
    throw new Fail(
      415,
      "IMPORT_FILE_TYPE",
      "Only CSV files (.csv) can be imported.",
    );
  const lines = raw
      .split("\r\n\r\n")[1]
      .split(/\r?\n--/)[0]
      .replace(/^﻿/, "")
      .split(/\r?\n/)
      .filter(Boolean)
      .slice(1),
    seen = new Map();
  return {
    name: decodeURIComponent(name),
    rows: lines.map((l, i) => {
      const [n, ph = ""] = l.split(","),
        d = /([6-9]\d{9})$/.exec(ph.replace(/\D/g, ""))?.[1],
        row = i + 2;
      if (!d)
        return {
          row,
          outcome: "INVALID",
          errors: [
            {
              field: "phone",
              code: "INVALID_PHONE",
              message: "This is not an Indian mobile number.",
            },
          ],
        };
      if (seen.has(d))
        return {
          row,
          outcome: "DUPLICATE",
          duplicateOf: seen.get(d),
          errors: [
            {
              field: null,
              code: "DUPLICATE_IN_FILE",
              message: `Same phone number as row ${seen.get(d)}.`,
            },
          ],
        };
      if (db.ms.some((m) => m.gymId === g.id && m.phone === `+91${d}`))
        return {
          row,
          outcome: "INVALID",
          errors: [
            {
              field: null,
              code: "MEMBER_EXISTS",
              message: "This number is already in your member list.",
            },
          ],
        };
      seen.set(d, row);
      return { row, outcome: "VALID", _: { name: n, phone: `+91${d}` } };
    }),
  };
};
on(
  "POST",
  "/gyms/:gymId/member-imports/preview",
  ({ g, raw }) => {
    const f = parse(raw, g),
      n = (o) => f.rows.filter((r) => r.outcome === o).length;
    return {
      fileName: f.name,
      totalRows: f.rows.length,
      counts: {
        valid: n("VALID"),
        invalid: n("INVALID"),
        duplicate: n("DUPLICATE"),
      },
      rows: f.rows.map(({ _, ...r }) => r),
    };
  },
  own,
);
on(
  "POST",
  "/gyms/:gymId/member-imports",
  ({ g, raw, me }) => {
    const f = parse(raw, g);
    const rows = f.rows.map(({ _, ...r }) =>
      _
        ? {
            row: r.row,
            outcome: "IMPORTED",
            memberId: join(g, _, "MEMBER", "INVITED", { addedAt: iso() }).id,
            feeId: null,
          }
        : r,
    );
    const created = rows.filter((r) => r.outcome === "IMPORTED").length;
    const i = {
      importId: uuid(),
      gymId: g.id,
      fileName: f.name,
      status: "COMPLETED",
      totalRows: rows.length,
      counts: { created, skipped: rows.length - created, failed: 0 },
      rows,
      createdAt: iso(),
      completedAt: iso(),
      uploadedById: me.id,
    };
    db.imports.unshift(i);
    return [
      201,
      {
        importId: i.importId,
        fileName: i.fileName,
        status: i.status,
        totalRows: i.totalRows,
        counts: i.counts,
        rows,
      },
    ];
  },
  w(own),
);
const impView = (i) => ({
  importId: i.importId,
  fileName: i.fileName,
  status: i.status,
  totalRows: i.totalRows,
  importedRows: i.counts.created,
  failedRows: i.totalRows - i.counts.created,
  createdAt: i.createdAt,
  completedAt: i.completedAt,
});
on(
  "GET",
  "/gyms/:gymId/member-imports",
  ({ g, q }) =>
    page(
      db.imports.filter((i) => i.gymId === g.id),
      q,
      impView,
    ),
  own,
);
on(
  "GET",
  "/gyms/:gymId/member-imports/:id",
  ({ p }) => {
    const i = find(db.imports, (x) => x.importId === p.id, "IMPORT_NOT_FOUND");
    return {
      ...impView(i),
      uploadedById: i.uploadedById,
      counts: i.counts,
      rows: i.rows,
    };
  },
  own,
);
const win = () => Math.floor(Date.now() / 60000);
on(
  "GET",
  "/gyms/:gymId/check-in-qr",
  ({ g }) => {
    const token = `v1.${win()}.${"m".repeat(43)}`;
    return {
      gymId: g.id,
      token,
      qrPayload: `calfit://check-in?gym=${g.id}&t=${token}`,
      issuedAt: iso(win() * 60000),
      expiresAt: iso((win() + 1) * 60000),
      refreshAfterSeconds: Math.max(
        1,
        Math.ceil(((win() + 1) * 60000 - Date.now()) / 1000),
      ),
    };
  },
  own,
);
const present = (m, source, distanceM) => {
  if (
    db.checkins.some(
      (c) => c.userId === m.userId && c.date === today() && !c.voided,
    )
  )
    throw new Fail(
      409,
      "ALREADY_CHECKED_IN_TODAY",
      "You have already checked in today.",
    );
  const before = streak(m.userId).badges.length;
  const c = check(m, today(), source);
  Object.assign(c, { at: iso(), distanceM });
  const s = streak(m.userId);
  return [
    201,
    {
      checkIn: ciView(c),
      streak: s,
      newBadges: s.badges.slice(before).map(({ awardedAt, ...b }) => b),
    },
  ];
};
on(
  "POST",
  "/gyms/:gymId/check-ins",
  ({ g, me, body }) => {
    const m = find(
        db.ms,
        (x) =>
          x.gymId === g.id &&
          x.userId === me.id &&
          x.role === "MEMBER" &&
          x.status === "ACTIVE",
        "MEMBERSHIP_NOT_FOUND",
      ),
      n = Number(/^v1\.(\d+)\.m+$/.exec(body.token)?.[1]);
    if (!n || n > win())
      throw new Fail(
        400,
        "CHECKIN_TOKEN_INVALID",
        "This QR code is not valid for this gym. Scan the code on the gym screen.",
      );
    if (n < win() - 1)
      throw new Fail(
        400,
        "CHECKIN_TOKEN_EXPIRED",
        "This QR code has expired. Scan the current code on the gym screen.",
      );
    if (body.accuracyM > 100)
      throw new Fail(
        400,
        "CHECKIN_LOCATION_INACCURATE",
        "Your location is not accurate enough.",
      );
    const r = Math.PI / 180,
      a =
        Math.sin(((body.latitude - g.latitude) * r) / 2) ** 2 +
        Math.cos(g.latitude * r) *
          Math.cos(body.latitude * r) *
          Math.sin(((body.longitude - g.longitude) * r) / 2) ** 2,
      dist = Math.round(2 * 6371008.8 * Math.asin(Math.sqrt(a)));
    if (dist > g.checkInRadiusM)
      throw new Fail(
        400,
        "CHECKIN_TOO_FAR",
        `You are about ${dist} m from the gym. Check in within ${g.checkInRadiusM} m of it.`,
      );
    return present(m, "QR", dist);
  },
  all,
);
on(
  "GET",
  "/gyms/:gymId/check-ins",
  ({ g, q }) => {
    const date = q.get("date") ?? today();
    return {
      date,
      ...page(
        db.checkins
          .filter((c) => c.gymId === g.id && c.date === date)
          .sort((a, b) => a.at.localeCompare(b.at)),
        q,
        (c) => {
          const u = db.users.find((x) => x.id === c.userId);
          return {
            checkInId: c.id,
            memberId: c.memberId,
            userId: c.userId,
            name: u.name,
            username: u.username,
            avatarUrl: null,
            checkedInAt: c.at,
            source: c.source,
            distanceM: c.distanceM,
            voided: !!c.voided,
            voidedAt: c.voided?.at ?? null,
            voidReason: c.voided?.reason ?? null,
          };
        },
      ),
    };
  },
  own,
);
on(
  "POST",
  "/gyms/:gymId/members/:id/check-ins",
  ({ g, p }) => present(mem1(g, p.id), "MANUAL", null),
  w(own),
);
on(
  "POST",
  "/gyms/:gymId/check-ins/:id/void",
  ({ p, body }) => {
    const c = find(db.checkins, (x) => x.id === p.id, "CHECKIN_NOT_FOUND");
    c.voided = { at: iso(), reason: body.reason };
    return { checkIn: ciView(c), streak: streak(c.userId) };
  },
  w(own),
);
on("GET", "/users/me/streak", ({ me }) => streak(me.id));
on("GET", "/users/me/check-ins", ({ me, q }) =>
  page(
    db.checkins
      .filter((c) => c.userId === me.id)
      .sort((a, b) => b.at.localeCompare(a.at)),
    q,
    (c) => ({
      checkInId: c.id,
      gymId: c.gymId,
      gymName: db.gyms.find((g) => g.id === c.gymId).name,
      date: c.date,
      checkedInAt: c.at,
      source: c.source,
      voided: !!c.voided,
    }),
  ),
);
on(
  "GET",
  "/gyms/:gymId/holidays",
  ({ g, q }) => ({
    items: db.holidays
      .filter((h) => h.gymId === g.id && h.date >= (q.get("from") ?? today()))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ gymId, ...h }) => h),
  }),
  all,
);
on(
  "POST",
  "/gyms/:gymId/holidays",
  ({ g, body }) => {
    if (db.holidays.some((h) => h.gymId === g.id && h.date === body.date))
      throw new Fail(
        409,
        "HOLIDAY_EXISTS",
        "A holiday is already declared for this date.",
      );
    const h = { id: uuid(), date: body.date, reason: body.reason ?? null };
    db.holidays.push({ ...h, gymId: g.id });
    return [201, h];
  },
  w(own),
);
on(
  "DELETE",
  "/gyms/:gymId/holidays/:id",
  ({ p }) => {
    db.holidays = db.holidays.filter((h) => h.id !== p.id);
  },
  w(own),
);
on(
  "GET",
  "/gyms/:gymId/trainers",
  ({ g, q }) =>
    page(
      db.ms.filter(
        (m) =>
          m.gymId === g.id && m.role === "TRAINER" && m.status !== "REMOVED",
      ),
      q,
      trainerView,
    ),
  own,
);
on(
  "POST",
  "/gyms/:gymId/trainers",
  ({ g, body }) => [
    201,
    trainerView(join(g, body, "TRAINER", "INVITED", { addedAt: iso() })),
  ],
  w(own),
);
on(
  "DELETE",
  "/gyms/:gymId/trainers/:id",
  ({ p }) => {
    db.ms.find((m) => m.id === p.id).status = "REMOVED";
    db.assigned = db.assigned.filter((a) => a.trainer !== p.id);
  },
  w(own),
);
on(
  "GET",
  "/gyms/:gymId/trainers/:id/members",
  ({ g, p, q, me }) => {
    const id =
      p.id === "me"
        ? find(
            db.ms,
            (m) =>
              m.gymId === g.id && m.userId === me.id && m.role === "TRAINER",
            "TRAINER_NOT_FOUND",
          ).id
        : p.id;
    return page(
      db.assigned.filter((a) => a.trainer === id),
      q,
      (a) => {
        const m = db.ms.find((x) => x.id === a.member);
        return {
          memberId: m.id,
          userId: m.userId,
          name: who(m).name,
          username: who(m).username,
          avatarUrl: null,
          assignedAt: a.at,
        };
      },
    );
  },
  staff,
);
on(
  "PUT",
  "/gyms/:gymId/trainers/:id/members/:mid",
  ({ p }) => {
    const a = { trainer: p.id, member: p.mid, at: iso() };
    db.assigned.push(a);
    return [
      201,
      { trainerId: p.id, memberId: p.mid, assignedAt: a.at, created: true },
    ];
  },
  w(own),
);
on(
  "DELETE",
  "/gyms/:gymId/trainers/:id/members/:mid",
  ({ p }) => {
    db.assigned = db.assigned.filter(
      (a) => a.trainer !== p.id || a.member !== p.mid,
    );
  },
  w(own),
);
for (const [slug, kind] of [
  ["workout", "WORKOUT"],
  ["diet", "DIET"],
]) {
  const one = (g, id) =>
    find(
      db.templates,
      (t) => t.gymId === g.id && t.templateId === id && t.kind === kind,
      "TEMPLATE_NOT_FOUND",
    );
  const clean = (b) => ({
    title: b.title,
    description: b.description ?? null,
    ...(kind === "WORKOUT"
      ? {
          exercises: b.exercises.map((e) => ({
            restSeconds: null,
            notes: null,
            ...e,
          })),
        }
      : {
          targetCalories: b.targetCalories ?? null,
          meals: b.meals.map((m) => ({
            dayLabel: null,
            timeOfDay: null,
            calories: null,
            proteinG: null,
            carbsG: null,
            fatG: null,
            ...m,
          })),
        }),
  });
  on(
    "GET",
    `/gyms/:gymId/${slug}-templates`,
    ({ g, q }) =>
      page(
        db.templates.filter((t) => t.gymId === g.id && t.kind === kind),
        q,
        (t) => tplView(t),
      ),
    staff,
  );
  on(
    "POST",
    `/gyms/:gymId/${slug}-templates`,
    ({ g, me, body }) => {
      const t = tpl(kind, body.title, me, clean(body));
      t.gymId = g.id;
      return [201, tplView(t, true)];
    },
    w(staff),
  );
  on(
    "GET",
    `/gyms/:gymId/${slug}-templates/:id`,
    ({ g, p }) => tplView(one(g, p.id), true),
    staff,
  );
  on(
    "PUT",
    `/gyms/:gymId/${slug}-templates/:id`,
    ({ g, p, body }) =>
      tplView(
        Object.assign(one(g, p.id), clean(body), { updatedAt: iso() }),
        true,
      ),
    w(staff),
  );
  on(
    "DELETE",
    `/gyms/:gymId/${slug}-templates/:id`,
    ({ p }) => {
      db.templates = db.templates.filter((t) => t.templateId !== p.id);
    },
    w(staff),
  );
}
on(
  "POST",
  "/gyms/:gymId/members/:id/plans",
  ({ g, p, body, me }) => {
    const m = mem1(g, p.id);
    const assignments = [body.workoutTemplateId, body.dietTemplateId]
      .filter(Boolean)
      .map((id) => {
        const t = find(
          db.templates,
          (x) => x.templateId === id,
          "TEMPLATE_NOT_FOUND",
        );
        for (const a of db.sent)
          if (a.m === m && a.kind === t.kind) a.status = "ARCHIVED";
        return sentView(
          send(m, t, me, {
            note: body.note ?? null,
            startDate: body.startDate ?? null,
            endDate: body.endDate ?? null,
          }),
        );
      });
    return [201, { assignments }];
  },
  w(staff),
);
on(
  "GET",
  "/gyms/:gymId/members/:id/plans",
  ({ p, q }) =>
    page(
      db.sent.filter((a) => a.m.id === p.id),
      q,
      sentView,
    ),
  staff,
);
on(
  "POST",
  "/gyms/:gymId/plan-assignments/:id/archive",
  ({ p }) => {
    const a = find(
      db.sent,
      (x) => x.assignmentId === p.id,
      "ASSIGNMENT_NOT_FOUND",
    );
    a.status = "ARCHIVED";
    return sentView(a);
  },
  w(staff),
);
on("GET", "/users/me/plans", ({ me, q }) =>
  page(
    db.sent.filter(
      (a) => a.m.userId === me.id && a.status === (q.get("status") ?? "ACTIVE"),
    ),
    q,
    myPlan,
  ),
);
on("GET", "/users/me/plans/:id", ({ me, p }) => {
  const a = find(
    db.sent,
    (x) => x.assignmentId === p.id && x.m.userId === me.id,
    "PLAN_NOT_FOUND",
  );
  a.viewedAt ??= iso();
  const { title, description, exercises, meals, targetCalories } = a.copy;
  return {
    ...myPlan(a),
    plan: {
      title,
      description,
      ...(exercises ? { exercises } : { targetCalories, meals }),
    },
  };
});
const planView = ({ gymId, ...p }) => p;
on(
  "GET",
  "/gyms/:gymId/plans",
  ({ g, q }) => ({
    items: db.plans
      .filter(
        (p) =>
          p.gymId === g.id &&
          (p.isActive || q.get("includeInactive") === "true"),
      )
      .map(planView),
  }),
  own,
);
on(
  "POST",
  "/gyms/:gymId/plans",
  ({ g, body }) => {
    const p = plan(body.name, body.durationDays, body.price);
    Object.assign(p, { gymId: g.id, description: body.description || null });
    return [201, planView(p)];
  },
  w(own),
);
on(
  "PATCH",
  "/gyms/:gymId/plans/:id",
  ({ p, body }) =>
    planView(
      Object.assign(
        find(db.plans, (x) => x.planId === p.id, "PLAN_NOT_FOUND"),
        body,
      ),
    ),
  w(own),
);
on(
  "POST",
  "/gyms/:gymId/members/:id/fees",
  ({ g, p, body }) => {
    const m = mem1(g, p.id),
      pl = find(db.plans, (x) => x.planId === body.planId, "PLAN_NOT_FOUND"),
      end = add(body.startDate, pl.durationDays - 1);
    if (
      db.fees.some(
        (f) =>
          f.m === m && !f.isWaived && f.start <= end && f.end >= body.startDate,
      )
    )
      throw new Fail(
        409,
        "FEE_PERIOD_OVERLAP",
        "This member already has a fee that covers some of these days.",
      );
    return [
      201,
      feeView(
        fee(
          m,
          pl,
          body.startDate,
          body.dueDate ?? body.startDate,
          body.amount ?? pl.price,
        ),
        true,
      ),
    ];
  },
  w(own),
);
on(
  "GET",
  "/gyms/:gymId/fees",
  ({ g, q }) =>
    page(
      db.fees
        .filter(
          (f) =>
            f.gymId === g.id &&
            (!q.get("memberId") || f.m.id === q.get("memberId")),
        )
        .map((f) => feeView(f))
        .filter((f) => !q.get("status") || f.status === q.get("status"))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      q,
    ),
  own,
);
const fee1 = (p) => find(db.fees, (f) => f.id === p.id, "FEE_NOT_FOUND");
on("GET", "/gyms/:gymId/fees/:id", ({ p }) => feeView(fee1(p), true), own);
on(
  "POST",
  "/gyms/:gymId/fees/:id/payments",
  ({ p, body }) => {
    const f = fee1(p),
      { balance } = feeView(f);
    if (body.amount > balance)
      throw new Fail(
        409,
        "PAYMENT_EXCEEDS_BALANCE",
        `The payment is more than the balance of Rs ${balance.toFixed(2)}.`,
      );
    const payment = pay(
      f,
      body.amount,
      body.method,
      body.paidAt ? at(body.paidAt, "12:00") : iso(),
      body.note,
    );
    return [201, { payment, fee: feeView(f, true) }];
  },
  w(own),
);
on(
  "POST",
  "/gyms/:gymId/fees/:id/payments/:pid/reverse",
  ({ p, body }) => {
    const f = fee1(p),
      e = find(f.entries, (x) => x.paymentId === p.pid, "PAYMENT_NOT_FOUND");
    e.reversed = true;
    const payment = pay(
      f,
      -e.amount,
      e.method,
      iso(),
      `REVERSAL OF ${e.receiptNo}: ${body.reason}`,
      { kind: "REVERSAL", reversesReceiptNo: e.receiptNo },
    );
    return [201, { payment, fee: feeView(f, true) }];
  },
  w(own),
);
on(
  "POST",
  "/gyms/:gymId/fees/:id/waive",
  ({ p }) => {
    const f = fee1(p);
    f.waived = feeView(f).balance;
    f.isWaived = true;
    return feeView(f, true);
  },
  w(own),
);
on(
  "GET",
  "/gyms/:gymId/membership/fees",
  ({ g, me }) => ({
    items: db.fees
      .filter((f) => f.gymId === g.id && f.m.userId === me.id)
      .sort((a, b) => b.start.localeCompare(a.start))
      .map((f) => feeView(f, true, true)),
  }),
  all,
);
on(
  "GET",
  "/gyms/:gymId/broadcasts",
  ({ g, q }) =>
    page(
      db.casts.filter(
        (b) =>
          b.gymId === g.id &&
          (!q.get("pinned") || String(!!b.pinnedUntil) === q.get("pinned")),
      ),
      q,
      castView,
    ),
  all,
);
on(
  "POST",
  "/gyms/:gymId/broadcasts",
  ({ g, body }) => {
    if (
      body.pin &&
      db.casts.filter((b) => b.gymId === g.id && b.pinnedUntil).length >= 3
    )
      throw new Fail(
        409,
        "BROADCAST_PIN_LIMIT_REACHED",
        "This gym already has 3 pinned broadcasts. Unpin one first, or send this one without pinning.",
      );
    const b = cast(body.title, body.body, false);
    Object.assign(b, {
      gymId: g.id,
      sentAt: iso(),
      pinnedUntil: body.pin
        ? at(add(today(), body.pinDays ?? 7), "00:00")
        : null,
    });
    return [201, castView(b)];
  },
  w(own),
);
on(
  "POST",
  "/gyms/:gymId/broadcasts/:id/unpin",
  ({ p }) => {
    const b = find(
      db.casts,
      (x) => x.broadcastId === p.id,
      "BROADCAST_NOT_FOUND",
    );
    b.pinnedUntil = null;
    return castView(b);
  },
  w(own),
);
on(
  "DELETE",
  "/gyms/:gymId/broadcasts/:id",
  ({ p }) => {
    db.casts = db.casts.filter((b) => b.broadcastId !== p.id);
  },
  w(own),
);
on("GET", "/users/me/notifications", ({ me, q }) =>
  page(
    db.notes.filter((n) => n.userId === me.id),
    q,
    ({ userId, ...n }) => n,
  ),
);
on("PATCH", "/users/me/notifications/:id/read", ({ p, me }) => {
  const n = db.notes.find(
    (x) => x.id === p.id && x.userId === me.id && !x.readAt,
  );
  if (n) n.readAt = iso();
  return { updated: !!n };
});
on("DELETE", "/users/me", ({ me, body }) => {
  if (body.confirm !== "DELETE") throw new Fail(400, "VALIDATION_FAILED");
  const own = db.ms.filter((m) => m.userId === me.id);
  const gyms = own.filter((m) => m.role === "OWNER" && m.status === "ACTIVE");
  if (gyms.length && !body.closeGyms) throw new Fail(409, "GYMS_WILL_CLOSE");
  for (const m of gyms) db.gyms.find((g) => g.id === m.gymId).status = "SUSPENDED";
  for (const m of own) m.status = "REMOVED";
  for (const k of ["workouts", "lifts"]) db[k] = db[k].filter((x) => x.userId !== me.id);
  db.follows = db.follows.filter((f) => f.from !== me.id && f.to !== me.id);
  for (const [t, s] of db.sessions) if ((s.userId ?? s) === me.id) db.sessions.delete(t);
  Object.assign(me, { googleSub: null, email: null, phone: null, username: null, name: "Deleted account" });
});
const notifyOf = (me) => (me.notify ??= { pushFriends: true, pushGym: true, pushFees: true, pushReminders: true, emailFees: true, emailGym: true, emailFriends: true, emailStreaks: true });
on("GET", "/users/me/notification-settings", ({ me }) => notifyOf(me));
on("PATCH", "/users/me/notification-settings", ({ me, body }) => Object.assign(notifyOf(me), body));
on("POST", "/users/me/notification-settings/test", () => ({ result: "NOT_CONFIGURED", devices: 0, error: null }));
on("POST", "/users/me/device-tokens", () => ({ registered: true }));
on("DELETE", "/users/me/device-tokens", () => ({ removed: true }));

// Workouts, records and the leaderboard
const EXERCISES = [
  ["BENCH_PRESS", "Bench press"], ["SQUAT", "Squat"], ["DEADLIFT", "Deadlift"], ["OVERHEAD_PRESS", "Overhead press"],
  ["BARBELL_ROW", "Barbell row"], ["INCLINE_BENCH_PRESS", "Incline bench press"], ["FRONT_SQUAT", "Front squat"],
  ["ROMANIAN_DEADLIFT", "Romanian deadlift"], ["HIP_THRUST", "Hip thrust"], ["LEG_PRESS", "Leg press"],
  ["LAT_PULLDOWN", "Lat pulldown"], ["BICEP_CURL", "Bicep curl"],
].map(([key, name]) => ({ key, name }));
const exName = (key) => EXERCISES.find((e) => e.key === key)?.name ?? key;
const beats = (a, b) => a.weightKg > b.weightKg || (a.weightKg === b.weightKg && a.reps > b.reps);
const best = (list) => list.reduce((a, b) => (!a || beats(b, a) ? b : a), null);
const liftView = (l) => ({
  liftId: l.id, exercise: l.exercise, name: exName(l.exercise), weightKg: l.weightKg, reps: l.reps, performedOn: l.day,
  status: l.status, canRequestVerification: l.status === "SELF_REPORTED" && !!l.gymId,
});
const climb = (userId, exercise) => {
  const up = [];
  for (const l of db.lifts.filter((x) => x.userId === userId && x.exercise === exercise).sort((a, b) => a.day.localeCompare(b.day)))
    if (!up.length || beats(l, up.at(-1))) up.push(l);
  return up;
};
const workoutView = ({ userId, likes, hidden, ...x }) => x;
const logWorkout = (u, body) => {
  let x = db.workouts.find((y) => y.workoutId === body.id);
  if (!x) {
    const day = body.loggedOn ?? today();
    const exercises = body.exercises.map((e) => ({ exercise: e.exercise ?? null, name: e.exercise ? exName(e.exercise) : e.name, sets: e.sets }));
    const sets = exercises.flatMap((e) => e.sets);
    x = {
      userId: u.id, workoutId: body.id ?? uuid(), gymId: body.gymId ?? null, loggedOn: day, title: body.title ?? null,
      durationMin: body.durationMin ?? null, totalVolumeKg: sets.reduce((n, s) => n + s.reps * s.weightKg, 0),
      setsCount: sets.length, exercises, createdAt: iso(),
    };
    db.workouts.push(x);
    for (const key of new Set(exercises.map((e) => e.exercise).filter(Boolean))) {
      const top = best(exercises.filter((e) => e.exercise === key).flatMap((e) => e.sets).filter((s) => s.weightKg > 0));
      if (top) db.lifts.push({ id: uuid(), userId: u.id, workoutId: x.workoutId, gymId: x.gymId, exercise: key, ...top, day, status: "SELF_REPORTED" });
    }
  }
  const newRecords = db.lifts.filter((l) => l.workoutId === x.workoutId).flatMap((l) => {
    const old = best(db.lifts.filter((o) => o.userId === u.id && o.exercise === l.exercise && o !== l));
    return old && !beats(l, old) ? [] : [{ ...liftView(l), previous: old && liftView(old) }];
  });
  return { workout: workoutView(x), newRecords };
};
[[30, 50], [16, 55], [9, 57.5]].forEach(([n, kg]) =>
  logWorkout(mem, { gymId: g1.id, loggedOn: add(today(), -n), title: "Push day", exercises: [{ exercise: "BENCH_PRESS", sets: [{ reps: 8, weightKg: kg - 10 }, { reps: 5, weightKg: kg }] }] }));
many.slice(0, 6).forEach((m, i) => {
  logWorkout(db.users.find((u) => u.id === m.userId), { gymId: g1.id, loggedOn: add(today(), -i), exercises: [{ exercise: "BENCH_PRESS", sets: [{ reps: 5, weightKg: 45 + i * 12.5 }] }] });
  if (i % 2) db.lifts.at(-1).status = i === 3 ? "PENDING" : "VERIFIED";
});
on("GET", "/users/me/exercises", () => ({ items: EXERCISES }));
on("POST", "/users/me/workouts", ({ me, body }) => [201, logWorkout(me, body)]);
on("GET", "/users/me/workouts", ({ me, q }) =>
  page(db.workouts.filter((x) => x.userId === me.id).sort((a, b) => b.loggedOn.localeCompare(a.loggedOn) || b.createdAt.localeCompare(a.createdAt)), q, workoutView));
on("GET", "/users/me/workouts/:id", ({ me, p }) =>
  workoutView(find(db.workouts, (x) => x.workoutId === p.id && x.userId === me.id, "WORKOUT_NOT_FOUND")));
on("DELETE", "/users/me/workouts/:id", ({ me, p }) => {
  find(db.workouts, (x) => x.workoutId === p.id && x.userId === me.id, "WORKOUT_NOT_FOUND");
  db.workouts = db.workouts.filter((x) => x.workoutId !== p.id);
  db.lifts = db.lifts.filter((l) => l.workoutId !== p.id);
});
on("GET", "/users/me/fitness", ({ me }) => {
  const mine = db.workouts.filter((x) => x.userId === me.id);
  const monday = add(today(), -((new Date(today()).getUTCDay() + 6) % 7));
  return {
    totalWorkouts: mine.length,
    totalVolumeKg: mine.reduce((n, x) => n + x.totalVolumeKg, 0),
    weeks: Array.from({ length: 8 }, (_, i) => {
      const weekStart = add(monday, (i - 7) * 7);
      const inWeek = mine.filter((x) => x.loggedOn >= weekStart && x.loggedOn < add(weekStart, 7));
      return { weekStart, workouts: inWeek.length, volumeKg: inWeek.reduce((n, x) => n + x.totalVolumeKg, 0) };
    }),
    records: EXERCISES.flatMap(({ key }) => {
      const up = climb(me.id, key);
      return up.length ? [{ ...liftView(up.at(-1)), previous: up.length > 1 ? liftView(up.at(-2)) : null }] : [];
    }),
  };
});
on("GET", "/users/me/records/:exercise", ({ me, p }) => ({
  exercise: p.exercise, name: exName(p.exercise),
  timesLogged: db.lifts.filter((l) => l.userId === me.id && l.exercise === p.exercise).length,
  history: climb(me.id, p.exercise).reverse().map(liftView),
}));
on("POST", "/users/me/lifts/:id/request-verification", ({ me, p }) => {
  const l = find(db.lifts, (x) => x.id === p.id && x.userId === me.id, "LIFT_NOT_FOUND");
  l.status = "PENDING";
  return liftView(l);
});
on("GET", "/gyms/:gymId/leaderboard", ({ g, me, q }) => {
  const verified = q.get("verified") === "true";
  const lifts = db.lifts.filter((l) => l.gymId === g.id && l.exercise === q.get("exercise") && (verified ? l.status === "VERIFIED" : l.status !== "REJECTED"));
  const tops = [...new Set(lifts.map((l) => l.userId))]
    .map((id) => ({ u: db.users.find((u) => u.id === id), l: best(lifts.filter((l) => l.userId === id)) }))
    .filter(({ u }) => u.privacy === "PUBLIC" || u.id === me.id)
    .sort((a, b) => b.l.weightKg - a.l.weightKg || b.l.reps - a.l.reps);
  const items = tops.map(({ u, l }) => ({
    rank: 1 + tops.filter((t) => beats(t.l, l)).length, userId: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl ?? null, isMe: u.id === me.id,
    weightKg: l.weightKg, reps: l.reps, performedOn: l.day, verified: l.status === "VERIFIED",
  }));
  return { exercise: q.get("exercise"), name: exName(q.get("exercise")), verifiedOnly: verified, items, me: items.find((i) => i.isMe) ?? null };
}, all);
on("GET", "/gyms/:gymId/lift-requests", ({ g, me }) => ({
  items: db.lifts.filter((l) => l.gymId === g.id && l.status === "PENDING" && l.userId !== me.id).map((l) => {
    const { id, name, username } = db.users.find((u) => u.id === l.userId);
    const { status, canRequestVerification, ...view } = liftView(l);
    return { ...view, requestedAt: iso(), user: { id, name, username, avatarUrl: null } };
  }),
  nextCursor: null,
}), staff);
on("POST", "/gyms/:gymId/lift-requests/:id/review", ({ g, p, body }) => {
  const l = find(db.lifts, (x) => x.id === p.id && x.gymId === g.id, "LIFT_NOT_FOUND");
  if (l.status !== "PENDING") throw new Fail(409, "LIFT_ALREADY_REVIEWED");
  l.status = body.approve ? "VERIFIED" : "REJECTED";
  note(db.users.find((u) => u.id === l.userId), "LIFT_REVIEWED", body.approve ? "Your lift is verified" : "Your lift was not verified",
    `${exName(l.exercise)}, ${l.weightKg} kg x ${l.reps}`, { gymId: g.id, liftId: l.id, exercise: l.exercise });
  return { liftId: l.id, status: l.status };
}, w(staff));

// Friends and the feed
const uid = (id) => find(db.users, (u) => u.id === id && !hidden(id), "PERSON_NOT_FOUND");
let viewer = null; // set by every social route, for the block rule
const hidden = (id) => !!viewer && db.blocks.some((b) => (b.from === viewer && b.to === id) || (b.from === id && b.to === viewer));
const tie = (from, to) => db.follows.find((f) => f.from === from && f.to === to);
const yes = (from, to) => tie(from, to)?.ok === true;
const nameOf = (u) => ({ userId: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl ?? null });
const personView = (me, u) => {
  const mine = tie(me.id, u.id), theirs = tie(u.id, me.id);
  return {
    ...nameOf(u), isPrivate: u.privacy === "PRIVATE",
    relation: { isMe: u.id === me.id, follow: mine ? (mine.ok ? "FOLLOWING" : "REQUESTED") : "NONE", followsMe: !!theirs?.ok, requestedMe: !!theirs && !theirs.ok, friends: !!mine?.ok && !!theirs?.ok },
  };
};
const gymsOf = (id) => db.ms.filter((m) => m.userId === id && m.status === "ACTIVE").map((m) => m.gymId);
const sameGym = (a, b) => gymsOf(a).some((g) => gymsOf(b).includes(g));
const shares = (u) => (u.sharing ??= { shareAchievements: true, shareCheckIns: false, isDiscoverable: false });
const sees = (me, u) => u.id === me.id || u.privacy === "PUBLIC" || yes(me.id, u.id);
const commentsOf = (id) => db.comments.filter((c) => c.postId === id && !hidden(c.userId));
const writtenView = (me, x) => ({
  postId: x.id, kind: "POST", createdAt: x.at, author: nameOf(db.users.find((u) => u.id === x.userId)), isMine: x.userId === me.id, caption: x.caption, photo: x.photo,
  records: [], badge: null, gymName: null, likesCount: x.likes.size, commentsCount: commentsOf(x.id).length, likedByMe: x.likes.has(me.id),
});
const postsFor = (me, scope) =>
  [...db.posts.filter((x) => { const u = db.users.find((y) => y.id === x.userId); return !x.hidden && !hidden(u.id) && sees(me, u) && scope(u); }).map((x) => writtenView(me, x)), ...db.workouts.filter((x) => !x.hidden && x.loggedOn >= add(today(), -20)).flatMap((x) => {
    const u = db.users.find((y) => y.id === x.userId);
    if (!u.name || hidden(u.id) || !shares(u).shareAchievements || !sees(me, u) || !scope(u)) return [];
    const records = db.lifts.filter((l) => l.workoutId === x.workoutId && l.status !== "REJECTED").flatMap((l) => {
      const up = climb(u.id, l.exercise), i = up.indexOf(l);
      return i < 0 ? [] : [{ exercise: l.exercise, name: exName(l.exercise), weightKg: l.weightKg, reps: l.reps, performedOn: l.day, verified: l.status === "VERIFIED", previousKg: up[i - 1]?.weightKg ?? null }];
    });
    if (!records.length) return [];
    const likes = (x.likes ??= new Set());
    return [{
      postId: x.workoutId, kind: "RECORD", createdAt: x.loggedOn === today() ? x.createdAt : `${x.loggedOn}T12:30:00.000Z`, author: nameOf(u), isMine: u.id === me.id, caption: null, photo: null,
      records, badge: null, gymName: null, likesCount: likes.size, commentsCount: commentsOf(x.workoutId).length, likedByMe: likes.has(me.id),
    }];
  })].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const social = (method, path, fn) => on(method, path, (c) => { viewer = c.me.id; return fn(c); });
social("GET", "/users/me/feed", ({ me, q }) => page(postsFor(me, (u) => (q.get("scope") === "gym" ? u.privacy === "PUBLIC" && sameGym(me.id, u.id) : u.id === me.id || yes(me.id, u.id))), q));
social("GET", "/users/me/people/search", ({ me, q }) => {
  const t = (q.get("q") ?? "").replace(/^@/, "").toLowerCase();
  return { items: db.users.filter((u) => u.name && u.username && u.id !== me.id && !hidden(u.id) && (u.username === t || ((u.name.toLowerCase().includes(t) || u.username.includes(t)) && (yes(me.id, u.id) || (u.privacy === "PUBLIC" && (shares(u).isDiscoverable || sameGym(me.id, u.id))))))).slice(0, 30).map((u) => personView(me, u)) };
});
social("GET", "/users/me/people/suggestions", ({ me }) => ({ items: db.users.filter((u) => u.name && u.username && u.id !== me.id && !hidden(u.id) && u.privacy === "PUBLIC" && sameGym(me.id, u.id) && !tie(me.id, u.id)).slice(0, 30).map((u) => personView(me, u)) }));
social("GET", "/users/me/follow-requests", ({ me }) => ({ items: db.follows.filter((f) => f.to === me.id && !f.ok).map((f) => personView(me, uid(f.from))) }));
social("POST", "/users/me/follow-requests/:id", ({ me, p, body }) => {
  const f = find(db.follows, (x) => x.from === p.id && x.to === me.id && !x.ok, "FOLLOW_REQUEST_NOT_FOUND");
  if (body.accept) f.ok = true;
  else db.follows = db.follows.filter((x) => x !== f);
  return personView(me, uid(p.id));
});
social("GET", "/users/me/blocked", ({ me }) => ({ items: db.blocks.filter((b) => b.from === me.id).map((b) => nameOf(db.users.find((u) => u.id === b.to))) }));
social("GET", "/users/me/sharing", ({ me }) => shares(me));
social("PATCH", "/users/me/sharing", ({ me, body }) => Object.assign(shares(me), body));
social("GET", "/people/:id", ({ me, p }) => {
  const u = uid(p.id), view = personView(me, u), open = sees(me, u);
  return {
    ...view, bio: open ? u.bio : null, followersCount: db.follows.filter((f) => f.to === u.id && f.ok).length, followingCount: db.follows.filter((f) => f.from === u.id && f.ok).length,
    canSeeActivity: open, gyms: [...new Set(gymsOf(u.id))].filter((g) => view.relation.friends || gymsOf(me.id).includes(g)).map((g) => ({ gymId: g, name: db.gyms.find((x) => x.id === g).name })),
    stats: open && shares(u).shareAchievements ? {
      currentStreak: 3, longestStreak: 9, badges: [{ code: "STREAK_7", name: "7 Day Streak", threshold: 7 }],
      records: EXERCISES.flatMap(({ key, name }) => { const l = climb(u.id, key).at(-1); return l ? [{ exercise: key, name, weightKg: l.weightKg, reps: l.reps, performedOn: l.day, verified: l.status === "VERIFIED" }] : []; }),
    } : null,
    canCheer: view.relation.friends && !db.cheers.has(`${me.id}${u.id}${today()}`),
  };
});
social("GET", "/people/:id/posts", ({ me, p, q }) => page(postsFor(me, (u) => u.id === p.id), q));
for (const [side, at, other] of [["followers", "to", "from"], ["following", "from", "to"]])
  social("GET", `/people/:id/${side}`, ({ me, p, q }) => page(sees(me, uid(p.id)) ? db.follows.filter((f) => f[at] === p.id && f.ok && !hidden(f[other])).map((f) => personView(me, uid(f[other]))) : [], q));
const unlink = (from, to) => { db.follows = db.follows.filter((f) => !(f.from === from && f.to === to)); };
social("PUT", "/people/:id/follow", ({ me, p }) => {
  const u = uid(p.id);
  if (u.id === me.id) throw new Fail(409, "CANNOT_FOLLOW_YOURSELF");
  if (!tie(me.id, u.id)) {
    const ok = u.privacy === "PUBLIC";
    db.follows.push({ from: me.id, to: u.id, ok });
    note(u, ok ? "FOLLOW" : "FOLLOW_REQUEST", ok ? "New follower" : "New follow request", `${me.name} ${ok ? "follows you now" : "wants to follow you"}.`, { userId: me.id });
  }
  return personView(me, u);
});
social("DELETE", "/people/:id/follow", ({ me, p }) => { unlink(me.id, p.id); return personView(me, uid(p.id)); });
social("DELETE", "/people/:id/follower", ({ me, p }) => { unlink(p.id, me.id); return personView(me, uid(p.id)); });
social("POST", "/people/:id/cheer", ({ me, p }) => {
  const u = uid(p.id), key = `${me.id}${u.id}${today()}`;
  if (!personView(me, u).relation.friends) throw new Fail(403, "NOT_FRIENDS");
  if (db.cheers.has(key)) throw new Fail(409, "ALREADY_CHEERED");
  db.cheers.add(key);
  note(u, "CHEER", `${me.name} cheers you on`, "Strong work! Keep it going.", { userId: me.id });
  return { sent: true };
});
social("PUT", "/people/:id/block", ({ me, p }) => { uid(p.id); unlink(me.id, p.id); unlink(p.id, me.id); db.blocks.push({ from: me.id, to: p.id }); });
social("DELETE", "/people/:id/block", ({ me, p }) => { db.blocks = db.blocks.filter((b) => !(b.from === me.id && b.to === p.id)); });
social("POST", "/people/:id/report", () => ({ received: true }));
social("POST", "/posts/:id/report", () => ({ received: true }));
const anyPost = (id) => find([...db.posts, ...db.workouts], (y) => (y.workoutId ?? y.id) === id && !y.hidden, "POST_NOT_FOUND");
const photoOf = (req) => ({ url: `http://${req.headers.host}/mock-photo.svg`, width: 1200, height: 900 });
social("POST", "/users/me/uploads", ({ req }) => ({ uploadUrl: `http://${req.headers.host}/mock-upload`, fields: { public_id: uuid() } }));
social("PUT", "/users/me/photo", ({ me, req }) => ({ avatarUrl: (me.avatarUrl = photoOf(req).url) }));
on("POST", "/gyms/:gymId/photos", ({ g, req }) => {
  g.photos ??= [];
  if (g.photos.length >= 8) throw new Fail(409, "TOO_MANY_GYM_PHOTOS", "A gym can have up to 8 photos. Remove one first.");
  g.photos.push({ photoId: uuid(), ...photoOf(req) });
  return [201, { items: g.photos }];
}, own);
on("DELETE", "/gyms/:gymId/photos/:photoId", ({ g, p }) => ({ items: (g.photos = (g.photos ?? []).filter((x) => x.photoId !== p.photoId)) }), own);
social("DELETE", "/users/me/photo", ({ me }) => ({ avatarUrl: (me.avatarUrl = null) }));
social("POST", "/posts", ({ me, body, req }) => {
  if (!body.caption && !body.photo) throw new Fail(400, "VALIDATION_FAILED");
  const x = { id: body.id ?? uuid(), userId: me.id, at: iso(), caption: body.caption ?? null, photo: body.photo ? photoOf(req) : null, likes: new Set() };
  db.posts.push(x);
  return writtenView(me, x);
});
social("GET", "/posts/:id", ({ me, p }) => find(postsFor(me, () => true), (x) => x.postId === p.id, "POST_NOT_FOUND"));
const commentView = (me, c) => ({ commentId: c.id, body: c.body, createdAt: c.at, author: nameOf(db.users.find((u) => u.id === c.userId)), isMine: c.userId === me.id, canDelete: c.userId === me.id || anyPost(c.postId).userId === me.id });
social("GET", "/posts/:id/comments", ({ me, p, q }) => (anyPost(p.id), page(commentsOf(p.id).map((c) => commentView(me, c)), q)));
social("POST", "/posts/:id/comments", ({ me, p, body }) => {
  const x = anyPost(p.id), c = { id: uuid(), postId: p.id, userId: me.id, body: body.body.trim(), at: iso() };
  db.comments.push(c);
  if (x.userId !== me.id) note(db.users.find((u) => u.id === x.userId), "COMMENT", `${me.name} commented on your post`, c.body, { postId: p.id, userId: me.id, commentId: c.id });
  return commentView(me, c);
});
social("DELETE", "/comments/:id", ({ me, p }) => { const c = find(db.comments, (x) => x.id === p.id, "COMMENT_NOT_FOUND"); if (!commentView(me, c).canDelete) throw new Fail(404, "COMMENT_NOT_FOUND"); db.comments = db.comments.filter((x) => x !== c); });
social("POST", "/comments/:id/report", () => ({ received: true }));
for (const [method, on] of [["PUT", true], ["DELETE", false]])
  social(method, "/posts/:id/like", ({ me, p }) => {
    const x = anyPost(p.id), likes = (x.likes ??= new Set());
    likes[on ? "add" : "delete"](me.id);
    return { postId: p.id, likedByMe: on, likesCount: likes.size };
  });
social("DELETE", "/posts/:id", ({ me, p }) => { const x = anyPost(p.id); if (x.userId !== me.id) throw new Fail(404, "POST_NOT_FOUND"); x.hidden = true; });
many.slice(0, 2).forEach((m, i) => db.follows.push({ from: mem.id, to: m.userId, ok: true }, ...(i ? [] : [{ from: m.userId, to: mem.id, ok: true }])));

// Streaks together and challenges: enough to click through the screens.
const lite = (u) => ({ userId: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl ?? null });
db.buddies ??= []; db.binvites ??= []; db.challenges ??= [];
const buddyView = (me, b) => {
  const other = uid(b.a === me.id ? b.b : b.a);
  return { buddyId: b.id, partner: lite(other), status: "ALIVE", current: b.current, longest: b.current, endsToday: false, meToday: false, partnerToday: true, since: b.since };
};
const pairUp = (x, y) => { const b = { id: uuid(), a: x, b: y, current: 0, since: new Date().toISOString(), on: true }; db.buddies.push(b); return b; };
social("GET", "/users/me/buddies", ({ me }) => ({
  items: db.buddies.filter((b) => b.on && (b.a === me.id || b.b === me.id)).map((b) => buddyView(me, b)),
  incoming: db.binvites.filter((i) => i.to === me.id && i.status === "PENDING").map((i) => ({ inviteId: i.id, person: lite(uid(i.from)), expiresAt: i.expiresAt })),
  outgoing: db.binvites.filter((i) => i.from === me.id && i.to && i.status === "PENDING").map((i) => ({ inviteId: i.id, person: lite(uid(i.to)), expiresAt: i.expiresAt })),
  code: (({ code, expiresAt } = {}) => (code ? { code, expiresAt } : null))(db.binvites.find((i) => i.from === me.id && !i.to && i.status === "PENDING")),
}));
social("POST", "/users/me/buddies/code", ({ me }) => {
  for (const i of db.binvites) if (i.from === me.id && !i.to && i.status === "PENDING") i.status = "CANCELLED";
  const i = { id: uuid(), from: me.id, to: null, code: String(Math.floor(Math.random() * 1e6)).padStart(6, "0"), status: "PENDING", expiresAt: new Date(Date.now() + 864e5).toISOString() };
  db.binvites.push(i);
  return { code: i.code, expiresAt: i.expiresAt };
});
social("POST", "/users/me/buddies/join", ({ me, body }) => {
  const i = db.binvites.find((x) => x.code === body.code && x.status === "PENDING" && !x.to);
  if (!i) throw new Fail(404, "INVITE_NOT_FOUND", "This invite or code does not work any more. Codes last 24 hours.");
  if (i.from === me.id) throw new Fail(409, "OWN_CODE", "This is your own code. Ask your friend to enter it in their app.");
  Object.assign(i, { status: "ACCEPTED", to: me.id, code: null });
  return buddyView(me, pairUp(i.from, me.id));
});
social("POST", "/users/me/buddies/invites", ({ me, body }) => {
  const u = uid(body.userId);
  if (!personView(me, u).relation.friends) throw new Fail(403, "FRIENDS_ONLY", "You can do this only with friends: people who follow each other.");
  const i = { id: uuid(), from: me.id, to: u.id, status: "PENDING", expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() };
  db.binvites.push(i);
  note(u, "BUDDY_INVITE", "Streak together?", `${me.name} wants to keep a streak with you.`, { inviteId: i.id, userId: me.id });
  return { status: "PENDING", inviteId: i.id, buddy: null };
});
social("POST", "/users/me/buddies/invites/:id", ({ me, p, body }) => {
  const i = find(db.binvites, (x) => x.id === p.id && x.to === me.id && x.status === "PENDING", "INVITE_NOT_FOUND");
  i.status = body.accept ? "ACCEPTED" : "DECLINED";
  return { status: i.status, inviteId: i.id, buddy: body.accept ? buddyView(me, pairUp(i.from, me.id)) : null };
});
social("DELETE", "/users/me/buddies/invites/:id", ({ me, p }) => { for (const i of db.binvites) if (i.id === p.id && i.from === me.id && i.status === "PENDING") i.status = "CANCELLED"; });
social("DELETE", "/users/me/buddies/:id", ({ me, p }) => { find(db.buddies, (b) => b.id === p.id && b.on && (b.a === me.id || b.b === me.id), "BUDDY_NOT_FOUND").on = false; });
const challengeView = (me, c) => {
  const mine = c.from === me.id, ex = EXERCISES.find((e) => e.key === c.exercise);
  const score = (n) => (c.status === "ACTIVE" || c.status === "DONE" ? { value: n, text: c.kind === "CHECK_INS" ? `${n} check-ins` : "No lift yet" } : null);
  return { challengeId: c.id, kind: c.kind, exercise: c.exercise ?? null, title: c.kind === "CHECK_INS" ? "Most check-ins" : `Best ${ex?.name.toLowerCase() ?? "lift"}`, days: c.days, status: c.status, mine, opponent: lite(uid(mine ? c.to : c.from)),
    startDate: c.start ?? null, endDate: c.start ? add(c.start, c.days - 1) : null, daysLeft: c.start ? c.days : null, answerBy: c.status === "PENDING" ? add(today(), 3) : null, me: score(mine ? 2 : 1), them: score(mine ? 1 : 2), result: null };
};
social("GET", "/users/me/challenges", ({ me }) => ({ items: db.challenges.filter((c) => (c.from === me.id || c.to === me.id) && ["PENDING", "ACTIVE", "DONE"].includes(c.status)).map((c) => challengeView(me, c)) }));
social("POST", "/users/me/challenges", ({ me, body }) => {
  const u = uid(body.userId);
  if (!personView(me, u).relation.friends) throw new Fail(403, "FRIENDS_ONLY", "You can do this only with friends: people who follow each other.");
  const c = { id: uuid(), from: me.id, to: u.id, kind: body.kind, exercise: body.exercise, days: body.days, status: "PENDING" };
  db.challenges.push(c);
  note(u, "CHALLENGE_INVITE", "New challenge", `${me.name} challenged you.`, { challengeId: c.id, userId: me.id });
  return challengeView(me, c);
});
social("POST", "/users/me/challenges/:id", ({ me, p, body }) => {
  const c = find(db.challenges, (x) => x.id === p.id && x.to === me.id && x.status === "PENDING", "CHALLENGE_NOT_FOUND");
  Object.assign(c, body.accept ? { status: "ACTIVE", start: today() } : { status: "DECLINED" });
  return challengeView(me, c);
});
social("DELETE", "/users/me/challenges/:id", ({ me, p }) => { for (const c of db.challenges) if (c.id === p.id && c.from === me.id && c.status === "PENDING") c.status = "CANCELLED"; });
on("POST", "/users/me/streak/pause", () => { throw new Fail(409, "STREAK_NOT_ACTIVE", "There is no streak to pause. Check in to start one."); });
on("DELETE", "/users/me/streak/pause", ({ me }) => streak(me.id));

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x"),
    cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        "*, Authorization, Content-Type, X-Request-Id",
      "Access-Control-Allow-Methods": "*",
    };
  if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
  let raw = "";
  req.setEncoding("utf8");
  for await (const c of req) raw += c;
  const reply = (status, data) => {
    console.log(req.method, url.pathname, status, data?.code ?? "");
    if (data === undefined) return res.writeHead(204, cors).end();
    const text = typeof data === "string";
    res
      .writeHead(status, {
        ...cors,
        "Content-Type": text ? "text/csv" : "application/json",
      })
      .end(text ? data : JSON.stringify(data));
  };
  // The photo store: forgets what it gets and always shows the same picture.
  if (url.pathname === "/mock-upload") return reply(200, { public_id: uuid(), version: 1, signature: "0".repeat(40), width: 1200, height: 900 });
  if (url.pathname === "/mock-photo.svg") return res.writeHead(200, { ...cors, "Content-Type": "image/svg+xml" }).end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 9"><rect width="12" height="9" fill="#A9CAFF"/><circle cx="6" cy="4.5" r="2.6" fill="#FFBD59"/></svg>');
  try {
    const route = routes
      .filter((r) => r.method === req.method)
      .map((r) => ({ ...r, m: r.re.exec(url.pathname) }))
      .find((r) => r.m);
    if (!route)
      throw new Fail(404, "NOT_FOUND", `Cannot ${req.method} ${url.pathname}`);
    const ctx = {
      p: route.m.groups ?? {},
      q: url.searchParams,
      raw,
      req,
      body:
        /json/.test(req.headers["content-type"] ?? "") && raw
          ? JSON.parse(raw)
          : {},
    };
    if (!route.open) {
      const s = db.sessions.get(req.headers.authorization?.slice(7));
      if (!s)
        throw new Fail(
          401,
          "SESSION_REVOKED",
          "This session has been signed out.",
        );
      if (s.exp < Date.now())
        throw new Fail(401, "TOKEN_EXPIRED", "The access token has expired.");
      ctx.me = s.u;
    }
    if (route.roles) {
      const roles = db.ms
        .filter(
          (m) =>
            m.gymId === ctx.p.gymId &&
            m.userId === ctx.me.id &&
            m.status === "ACTIVE",
        )
        .map((m) => m.role);
      if (!roles.length) throw new Fail(404, "GYM_NOT_FOUND", "Gym not found.");
      if (!roles.some((r) => route.roles.includes(r)))
        throw new Fail(
          403,
          "GYM_FORBIDDEN",
          "You do not have permission to do this in this gym.",
        );
      ctx.g = db.gyms.find((g) => g.id === ctx.p.gymId);
      ctx.roles = roles;
      if (route.write && readOnly(ctx.g))
        throw new Fail(
          403,
          "GYM_READ_ONLY",
          "This gym is read-only because its subscription is not active.",
        );
    }
    const out = route.fn(ctx);
    Array.isArray(out) ? reply(out[0], out[1]) : reply(200, out);
  } catch (e) {
    const f =
      e instanceof Fail
        ? e
        : (console.error(e),
          new Fail(500, "INTERNAL_SERVER_ERROR", "Internal server error"));
    reply(f.status, {
      statusCode: f.status,
      error: "Error",
      code: f.code,
      message: f.message,
      ...(f.details ? { details: f.details } : {}),
      path: url.pathname,
      timestamp: iso(),
      requestId: req.headers["x-request-id"] ?? uuid(),
    });
  }
}).listen(Number(process.env.PORT ?? 3000), "0.0.0.0", () =>
  console.log("Mock API on http://localhost:3000/api/v1"),
);
