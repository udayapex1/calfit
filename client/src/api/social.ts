import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { gymPath, queryClient, usePages, useWrite, type BodyOf } from './query'
import type { FeedPost, Liked, Page, Person, PersonName, PersonProfile, PostComment, Sharing } from './types'

import { patchPost } from '@/lib/social'

type Items<T> = { items: T[] }
type Pages = { pages: Page<FeedPost>[]; pageParams: unknown[] }
export type FeedScope = 'following' | 'gym'
export type Report = BodyOf<'/api/v1/people/{userId}/report', 'post'>
export type CheerKind = BodyOf<'/api/v1/people/{userId}/cheer', 'post'>['kind']

const person = (id: string, rest = '') => `/people/${encodeURIComponent(id)}${rest}`
/** Who follows whom decides what every one of these shows. */
const changed = [['people'], ['feed']]

export const useFeed = (scope: FeedScope) => usePages<FeedPost>(['feed', scope], '/users/me/feed', { scope })
export const usePersonPosts = (id: string) => usePages<FeedPost>(['feed', 'person', id], person(id, '/posts'))

export const useSearchPeople = (q: string) =>
  useQuery({ queryKey: ['people', 'search', q], queryFn: ({ signal }) => request<Items<Person>>('/users/me/people/search', { query: { q }, signal }), enabled: q.length >= 2 })
export const useSuggestions = (enabled = true) =>
  useQuery({ queryKey: ['people', 'suggestions'], queryFn: ({ signal }) => request<Items<Person>>('/users/me/people/suggestions', { signal }), enabled })
export const useFollowRequests = (enabled = true) =>
  useQuery({ queryKey: ['people', 'requests'], queryFn: ({ signal }) => request<Items<Person>>('/users/me/follow-requests', { signal }), enabled })
export const useBlocked = () => useQuery({ queryKey: ['people', 'blocked'], queryFn: ({ signal }) => request<Items<PersonName>>('/users/me/blocked', { signal }) })
export const usePerson = (id: string) => useQuery({ queryKey: ['people', 'profile', id], queryFn: ({ signal }) => request<PersonProfile>(person(id), { signal }), enabled: !!id })
export const useConnections = (id: string, side: 'followers' | 'following') => usePages<Person>(['people', 'connections', id, side], person(id, `/${side}`))

export const useFollow = (onDone?: (p: Person) => void) =>
  useWrite<{ userId: string; on: boolean }, Person>({ run: ({ userId, on }) => request(person(userId, '/follow'), { method: on ? 'PUT' : 'DELETE' }), refresh: changed, onDone })
export const useAnswerRequest = () =>
  useWrite<{ userId: string; accept: boolean }, Person>({ run: ({ userId, accept }) => request(`/users/me/follow-requests/${userId}`, { method: 'POST', body: { accept } }), refresh: changed })
export const useRemoveFollower = (onDone: () => void) =>
  useWrite<string, Person>({ run: (id) => request(person(id, '/follower'), { method: 'DELETE' }), refresh: changed, onDone })
export const useCheer = (onDone: () => void) =>
  useWrite<{ userId: string; kind: CheerKind }, { sent: boolean }>({ run: ({ userId, kind }) => request(person(userId, '/cheer'), { method: 'POST', body: { kind } }), refresh: [['people', 'profile']], onDone })
export const useBlock = (onDone: () => void) =>
  useWrite<{ userId: string; on: boolean }, void>({ run: ({ userId, on }) => request(person(userId, '/block'), { method: on ? 'PUT' : 'DELETE' }), refresh: [...changed, ['gym']], onDone })
export const useReport = (onDone: () => void) =>
  useWrite<{ about: 'people' | 'posts' | 'comments'; id: string; body: Report }, { received: boolean }>({ run: ({ about, id, body }) => request(`/${about}/${encodeURIComponent(id)}/report`, { method: 'POST', body }), onDone })

const postKey = (id: string) => ['post', id]
export const usePost = (id: string) => useQuery({ queryKey: postKey(id), queryFn: ({ signal }) => request<FeedPost>(`/posts/${encodeURIComponent(id)}`, { signal }), enabled: !!id })
/** Changes a post wherever it is loaded: in every feed and on its own screen. */
function patch(postId: string, change: (p: FeedPost) => FeedPost | null) {
  queryClient.setQueriesData<Pages>({ queryKey: ['feed'] }, (d) => patchPost(d, postId, change))
  queryClient.setQueryData<FeedPost>(postKey(postId), (p) => (p && change(p)) ?? undefined)
}
/** Hype changes at once and is put right when the answer differs. `level`: 1 to 3, from holding the button. */
export const useLike = () =>
  useWrite<{ postId: string; on: boolean; level?: number }, Liked>({
    run: async ({ postId, on, level = 1 }) => {
      await Promise.all([['feed'], postKey(postId)].map((queryKey) => queryClient.cancelQueries({ queryKey }))) // an older answer must not undo the tap
      patch(postId, (p) => ({ ...p, likedByMe: on, myHype: on ? level : 0, likesCount: Math.max(0, p.likesCount + (on === p.likedByMe ? 0 : on ? 1 : -1)) }))
      return request(`/posts/${postId}/like`, on ? { method: 'PUT', body: { level } } : { method: 'DELETE' })
    },
    onDone: (r) => patch(r.postId, (p) => ({ ...p, likedByMe: r.likedByMe, likesCount: r.likesCount, myHype: r.myHype })),
    onFail: () => { for (const key of ['feed', 'post']) void queryClient.invalidateQueries({ queryKey: [key] }) },
  })
export const useDeletePost = (onDone: () => void) =>
  useWrite<string, void>({ run: (id) => request(`/posts/${id}`, { method: 'DELETE' }), refresh: [['feed']], onDone: (_, id) => { patch(id, () => null); onDone() } })

export type NewPost = BodyOf<'/api/v1/posts', 'post'>
export const useCreatePost = (onDone: () => void, onFail: (e: unknown) => void) =>
  useWrite<() => Promise<NewPost>, FeedPost>({ run: async (body) => request('/posts', { method: 'POST', body: await body() }), refresh: [['feed']], onDone, onFail })

// Posts as the gym, by its owner: shown to every member in the Home feed

const gymPostsKey = (gymId: string) => ['gym', gymId, 'posts']
export const useGymPosts = (gymId: string) => usePages<FeedPost>(gymPostsKey(gymId), gymPath(gymId, '/posts'))
export const useCreateGymPost = (gymId: string, onDone: () => void, onFail: (e: unknown) => void) =>
  useWrite<() => Promise<NewPost>, FeedPost>({ gymId, run: async (body) => request(gymPath(gymId, '/posts'), { method: 'POST', body: await body() }), refresh: [gymPostsKey(gymId), ['feed']], onDone, onFail })
/** Any post of the gym, also one an earlier owner wrote. */
export const useTakeDownGymPost = (gymId: string, onDone: () => void) =>
  useWrite<string, void>({ run: (id) => request(gymPath(gymId, `/posts/${id}`), { method: 'DELETE' }), refresh: [gymPostsKey(gymId), ['feed']], onDone: (_, id) => { patch(id, () => null); onDone() } })

const commentsKey = (postId: string) => ['comments', postId]
export const useComments = (postId: string) => usePages<PostComment>(commentsKey(postId), `/posts/${encodeURIComponent(postId)}/comments`, { limit: 50 }, !!postId)
const count = (postId: string, by: number) => patch(postId, (p) => ({ ...p, commentsCount: Math.max(0, p.commentsCount + by) }))
export const useComment = (postId: string, onDone: () => void) =>
  useWrite<string, PostComment>({ run: (body) => request(`/posts/${postId}/comments`, { method: 'POST', body: { body } }), refresh: [commentsKey(postId)], onDone: () => { count(postId, 1); onDone() } })
export const useDeleteComment = (postId: string, onDone: () => void) =>
  useWrite<string, void>({ run: (id) => request(`/comments/${id}`, { method: 'DELETE' }), refresh: [commentsKey(postId)], onDone: () => { count(postId, -1); onDone() } })

const sharing = ['people', 'sharing']
export const useSharing = () => useQuery({ queryKey: sharing, queryFn: ({ signal }) => request<Sharing>('/users/me/sharing', { signal }) })
export const useSetSharing = () =>
  useWrite<Partial<Sharing>, Sharing>({ run: (body) => request('/users/me/sharing', { method: 'PATCH', body }), refresh: [['feed'], ['people', 'profile']], onDone: (r) => queryClient.setQueryData(sharing, r) })
