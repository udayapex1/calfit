// All people, gyms and numbers below are fictional demo data.
export type Tone = 'lav' | 'sun' | 'sky' | 'rose' | 'lemon' | 'mint' | 'white' | 'ink'

export interface Member {
  id: string; name: string; handle: string; gym: string; bio: string
  followers: number; following: number; streak: number; workouts: number; role: 'member' | 'trainer'
  look: [tone: string, skin: string, hair: string, style: number]
  // leaderboard metrics, 0-100: consistency, strength, volume, activity, engagement, improvement
  week: number[]; month: number[]
}

export const GYMS = ['Northside Strength', 'Harbour Fitness Co.', 'Downtown Athletic']
export const ME = 'alex'

const m = (id: string, name: string, gym: number, bio: string, followers: number, following: number, streak: number, workouts: number,
  look: Member['look'], week: number[], month: number[], role: Member['role'] = 'member'): Member =>
  ({ id, name, handle: id + (role === 'trainer' ? '.coach' : '.lifts'), gym: GYMS[gym], bio, followers, following, streak, workouts, look, week, month, role })

export const MEMBERS: Member[] = [
  m('alex', 'Alex Morgan', 0, 'Chasing a 100 kg bench. Push, pull, legs, repeat.', 132, 98, 12, 24, ['#b7a0fb', '#e8b796', '#2b2118', 0], [87, 72, 66, 78, 61, 84], [87, 70, 68, 74, 63, 80]),
  m('priya', 'Priya Nair', 0, 'Runner who discovered barbells.', 418, 203, 31, 27, ['#ffbd59', '#b97a56', '#17120f', 1], [96, 68, 54, 88, 90, 71], [93, 66, 58, 85, 87, 69]),
  m('marcus', 'Marcus Reed', 0, 'Powerlifting. Slow reps, big plates.', 265, 110, 9, 21, ['#a9caff', '#7a4a33', '#14100e', 2], [74, 94, 97, 70, 52, 68], [78, 92, 95, 72, 55, 70]),
  m('jo', 'Jo Kim', 1, 'Mobility first, then everything else.', 190, 154, 18, 22, ['#ffa8f5', '#f1c9a5', '#3a2a1e', 3], [90, 58, 41, 82, 77, 89], [88, 60, 45, 79, 74, 91]),
  m('diego', 'Diego Alvarez', 0, 'Early sessions, strong coffee.', 143, 87, 6, 17, ['#b5ebc3', '#c98e63', '#1d1512', 4], [66, 75, 72, 59, 48, 92], [64, 73, 70, 61, 50, 86]),
  m('nina', 'Nina Petrova', 2, 'Climber. Pull day is every day.', 356, 241, 22, 25, ['#ffe24a', '#f3d2bb', '#8a4b23', 1], [89, 81, 62, 84, 69, 63], [91, 83, 65, 86, 72, 66]),
  m('maya', 'Maya Torres', 0, 'Strength coach. Form before load.', 1240, 180, 40, 28, ['#ffa8f5', '#a86b47', '#22150f', 1], [98, 86, 70, 95, 94, 60], [97, 85, 72, 94, 92, 62], 'trainer'),
  m('sam', 'Sam Carter', 0, 'Powerlifting coach. Ask me about your deadlift.', 870, 132, 25, 26, ['#a9caff', '#eabf9f', '#a5672f', 4], [92, 93, 88, 80, 71, 58], [90, 94, 90, 82, 73, 57], 'trainer'),
  m('lina', 'Lina Okafor', 1, 'Yoga and recovery coach.', 930, 310, 33, 25, ['#ffbd59', '#6b3f2a', '#100c0a', 3], [95, 61, 38, 91, 96, 65], [94, 62, 40, 90, 95, 67], 'trainer'),
  m('arjun', 'Arjun Mehta', 2, 'Conditioning coach. HIIT without the ego.', 610, 205, 15, 23, ['#b5ebc3', '#b0754f', '#191310', 2], [85, 70, 57, 93, 80, 74], [84, 71, 60, 90, 82, 73], 'trainer'),
]
export const byId = (id: string) => MEMBERS.find((x) => x.id === id) ?? MEMBERS[0]

export interface Comment { by: string; text: string }
export interface Post {
  id: string; by: string; ago: string; caption: string; likes: number; liked: boolean; comments: Comment[]
  workout?: { title: string; mins: number; volume: number; sets: number; prs: number }
  art?: number; photo?: string; badge?: string
}

export const POSTS: Post[] = [
  { id: 'p1', by: 'priya', ago: '18 min', caption: 'First bodyweight squat for reps. Six months ago the empty bar felt heavy.', likes: 64, liked: false, comments: [{ by: 'maya', text: 'That depth on rep five. Clean.' }, { by: 'marcus', text: 'Add 2.5 next week.' }], workout: { title: 'Leg Day', mins: 58, volume: 7420, sets: 18, prs: 1 }, art: 0 },
  { id: 'p2', by: 'maya', ago: '1 h', caption: 'Coaching note: film one working set per lift. You will spot more than you think.', likes: 212, liked: true, comments: [{ by: 'jo', text: 'Tried this today, very humbling.' }], art: 1 },
  { id: 'p3', by: 'marcus', ago: '3 h', caption: 'Deadlift moved. 190 for a double.', likes: 141, liked: false, comments: [], workout: { title: 'Pull Day', mins: 74, volume: 11860, sets: 21, prs: 1 } },
  { id: 'p4', by: 'jo', ago: '5 h', caption: 'Thirty minutes of hips and shoulders. Rest days count too.', likes: 48, liked: false, comments: [{ by: 'lina', text: 'Proud of you for not skipping it.' }], art: 2 },
  { id: 'p5', by: 'nina', ago: 'Yesterday', caption: '22 days in a row. Some of them were very short. All of them happened.', likes: 176, liked: false, comments: [], badge: '21-day streak' },
]

export const EXERCISES: { name: string; group: string }[] = [
  ['Bench Press', 'Chest'], ['Incline Dumbbell Press', 'Chest'], ['Cable Fly', 'Chest'], ['Shoulder Press', 'Shoulders'], ['Lateral Raises', 'Shoulders'],
  ['Triceps Pushdown', 'Arms'], ['Biceps Curl', 'Arms'], ['Deadlift', 'Back'], ['Barbell Row', 'Back'], ['Lat Pulldown', 'Back'], ['Seated Cable Row', 'Back'],
  ['Back Squat', 'Legs'], ['Leg Press', 'Legs'], ['Romanian Deadlift', 'Legs'], ['Walking Lunge', 'Legs'], ['Plank Press', 'Core'], ['Cable Crunch', 'Core'],
].map(([name, group]) => ({ name, group }))

export const PRS: Record<string, number> = {
  'Bench Press': 80, 'Incline Dumbbell Press': 28, 'Shoulder Press': 45, 'Lateral Raises': 12, 'Triceps Pushdown': 32, 'Deadlift': 140, 'Back Squat': 110,
  'Barbell Row': 70, 'Lat Pulldown': 65, 'Biceps Curl': 16, 'Leg Press': 180, 'Romanian Deadlift': 90, 'Cable Fly': 20, 'Seated Cable Row': 60, 'Walking Lunge': 24, 'Cable Crunch': 40, 'Plank Press': 20,
}

// [exercise, sets, reps, kg]
export const PLANS: { id: string; title: string; level: string; mins: number; tone: Tone; coach: string; moves: [string, number, number, number][] }[] = [
  { id: 'push', title: 'Push Day', level: 'Medium', mins: 55, tone: 'sun', coach: 'maya', moves: [['Bench Press', 4, 8, 70], ['Incline Dumbbell Press', 3, 10, 26], ['Shoulder Press', 3, 10, 40], ['Lateral Raises', 3, 15, 9], ['Triceps Pushdown', 3, 12, 28]] },
  { id: 'pull', title: 'Pull Day', level: 'Hard', mins: 60, tone: 'sky', coach: 'sam', moves: [['Deadlift', 3, 5, 120], ['Barbell Row', 4, 8, 60], ['Lat Pulldown', 3, 10, 55], ['Biceps Curl', 3, 12, 14]] },
  { id: 'legs', title: 'Leg Day', level: 'Hard', mins: 60, tone: 'lav', coach: 'sam', moves: [['Back Squat', 4, 6, 95], ['Romanian Deadlift', 3, 8, 80], ['Leg Press', 3, 12, 150], ['Walking Lunge', 3, 12, 18]] },
]

export const SESSIONS = [
  { id: 's1', day: 13, time: '18:00', end: '19:00', title: 'Yoga Group', level: 'Medium', room: 'Studio A', coach: 'lina', tone: 'sun' as Tone },
  { id: 's2', day: 14, time: '07:00', end: '07:30', title: 'HIIT Express', level: 'Hard', room: 'Floor 2', coach: 'arjun', tone: 'rose' as Tone },
  { id: 's3', day: 14, time: '18:30', end: '19:30', title: 'Power Lifting', level: 'Hard', room: 'Rack room', coach: 'sam', tone: 'lav' as Tone },
  { id: 's4', day: 16, time: '12:15', end: '13:00', title: 'Balance', level: 'Light', room: 'Studio B', coach: 'lina', tone: 'sky' as Tone },
  { id: 's5', day: 18, time: '17:30', end: '18:30', title: 'Technique Lab', level: 'Medium', room: 'Rack room', coach: 'maya', tone: 'mint' as Tone },
  { id: 's6', day: 19, time: '09:00', end: '10:00', title: 'Run Club', level: 'Light', room: 'Front desk', coach: 'arjun', tone: 'sun' as Tone },
]
export const WEEK = [['Sun', 13], ['Mon', 14], ['Tue', 15], ['Wed', 16], ['Thu', 17], ['Fri', 18], ['Sat', 19]] as const

export const CHALLENGES = [
  { id: 'c1', title: 'Show Up 4', kind: 'Weekly', desc: 'Train four days this week.', goal: 4, done: 3, unit: 'days', people: 86, ends: 'Ends Sunday', tone: 'lav' as Tone },
  { id: 'c2', title: '20-Tonne Week', kind: 'Weekly', desc: 'Lift 20,000 kg of total volume.', goal: 20000, done: 13500, unit: 'kg', people: 41, ends: 'Ends Sunday', tone: 'sun' as Tone },
  { id: 'c3', title: 'Northside December', kind: 'Club', desc: 'The whole gym logs 2,000 workouts together.', goal: 2000, done: 1284, unit: 'workouts', people: 212, ends: '18 days left', tone: 'sky' as Tone },
  { id: 'c4', title: 'Mobility Month', kind: 'Club', desc: 'Complete 8 recovery sessions.', goal: 8, done: 0, unit: 'sessions', people: 57, ends: '18 days left', tone: 'rose' as Tone },
]

export const BADGES = [
  { id: 'b1', title: '10-day streak', note: 'Earned 2 days ago', tone: 'lemon' as Tone },
  { id: 'b2', title: '80 kg bench', note: 'Personal record', tone: 'lav' as Tone },
  { id: 'b3', title: '100 workouts', note: 'Milestone', tone: 'sun' as Tone },
  { id: 'b4', title: 'Club player', note: '50 comments given', tone: 'rose' as Tone },
]

export const NOTIFS = [
  { id: 'n1', by: 'maya', text: 'assigned you a new Push Day plan.', ago: '10 min', read: false, to: '/workout' },
  { id: 'n2', by: 'priya', text: 'liked your workout summary.', ago: '42 min', read: false, to: '/feed' },
  { id: 'n3', by: 'marcus', text: 'passed you on the weekly leaderboard.', ago: '2 h', read: false, to: '/leaderboard' },
  { id: 'n4', by: 'jo', text: 'started following you.', ago: 'Yesterday', read: true, to: '/profile/jo' },
  { id: 'n5', by: 'sam', text: 'invited you to the 20-Tonne Week.', ago: 'Yesterday', read: true, to: '/challenges' },
]
