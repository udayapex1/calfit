import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { useWrite } from './query'
import type { PersonStories, Story, StoryRing, StoryViewer } from './types'

export const ringsKey = ['me-stories']
export const storiesKey = (userId: string) => ['stories', userId]
const id = (s: string) => encodeURIComponent(s)

type Upload = { publicId: string; version: number; signature: string; width: number; height: number }

/** The rings on Home: mine, then people with stories I have not seen. */
export const useStoryRings = (enabled = true) =>
  useQuery({ queryKey: ringsKey, queryFn: ({ signal }) => request<{ items: StoryRing[] }>('/users/me/stories', { signal }), enabled, refetchInterval: 60_000 })
export const useStories = (userId: string) =>
  useQuery({ queryKey: storiesKey(userId), queryFn: ({ signal }) => request<PersonStories>(`/people/${id(userId)}/stories`, { signal }), staleTime: 0 })
export const useViewers = (storyId: string | null) =>
  useQuery({ queryKey: ['story-viewers', storyId], queryFn: ({ signal }) => request<{ items: StoryViewer[] }>(`/stories/${id(storyId!)}/viewers`, { signal }), enabled: !!storyId })

export const addStory = (body: { photo?: Upload; video?: Upload; caption?: string }) => request<Story>('/users/me/stories', { method: 'POST', body })
export const markStorySeen = (storyId: string) => request(`/stories/${id(storyId)}/view`, { method: 'POST' })
export const useDeleteStory = (userId: string, onDone?: () => void) =>
  useWrite<string, void>({ run: (storyId) => request(`/stories/${id(storyId)}`, { method: 'DELETE' }), refresh: [ringsKey, storiesKey(userId)], onDone })
export const useReplyStory = (onDone?: (r: { chatId: string }) => void) =>
  useWrite<{ storyId: string; text: string }, { chatId: string }>({ run: ({ storyId, text }) => request(`/stories/${id(storyId)}/reply`, { method: 'POST', body: { text } }), refresh: [['me-chats']], onDone })
