import { useQuery } from '@tanstack/react-query'
import { Flame, ImagePlus, MessageCircle, Newspaper, Send, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FeedPost, Page, PostComment } from '@shared/types.ts'
import { fieldErrors, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGym, useGymId, useWritable } from '../gym'
import { fullDate, plural } from '../lib'
import { uploadPhoto } from '../photo'
import { Avatar, Button, Card, Confirm, Empty, ErrorBox, Head, IconButton, LoadMore, Modal, Skeleton, Spinner, TextArea } from '../ui'

const MAX_CAPTION = 500

export default function GymPosts() {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [writing, setWriting] = useState(false)
  const [deleting, setDeleting] = useState<FeedPost | null>(null)
  const key = [...gymKey(gymId), 'posts']
  const list = usePages<FeedPost>(key, gymPath(gymId, '/posts'))
  const remove = useWrite<string, void>({ run: (id) => request(gymPath(gymId, `/posts/${id}`), { method: 'DELETE' }), refresh: [key], done: 'Post taken down', onDone: () => setDeleting(null) })
  return (
    <>
      <Head title="Posts" sub="Post as your gym. Every member sees it in the Home feed of the app and can hype and comment. It sends no notification: use a notice for news that cannot wait. Up to 5 a day.">
        <Button icon={Send} disabled={!writable} onClick={() => setWriting(true)}>New post</Button>
      </Head>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={2} height={160} /> : list.items.length === 0
        ? <Empty icon={Newspaper} title="No posts yet" text="Show off new equipment, a member's milestone or this month's offer." action={writable ? <Button sm icon={Send} onClick={() => setWriting(true)}>Write the first one</Button> : undefined} />
        : <ul className="grid gap-4 lg:grid-cols-2">{list.items.map((p) => <PostItem key={p.postId} p={p} onDelete={() => setDeleting(p)} />)}</ul>}
      <LoadMore list={list} />
      <Compose open={writing} onClose={() => setWriting(false)} />
      <Confirm open={!!deleting} onClose={() => setDeleting(null)} title="Take this post down?" danger action="Take down" busy={remove.isPending} text="It goes from every member's feed, with its photo, hypes and comments." onConfirm={() => deleting && remove.mutate(deleting.postId)} />
    </>
  )
}

function PostItem({ p, onDelete }: { p: FeedPost; onDelete: () => void }) {
  const [comments, setComments] = useState(false)
  return (
    <li>
      <Card className="flex h-full flex-col gap-3">
        <div className="flex items-start gap-3">
          <p className="flex-1 text-sm text-mute">{fullDate(p.createdAt)}{p.author.name ? ` · by ${p.isMine ? 'you' : p.author.name}` : ''}</p>
          <IconButton icon={Trash2} label="Take down" onClick={onDelete} />
        </div>
        {p.photo && <img src={p.photo.url} alt="" className="max-h-96 w-full rounded-3xl bg-app object-cover" style={{ aspectRatio: `${p.photo.width} / ${p.photo.height}` }} />}
        {p.caption && <p className="whitespace-pre-line break-words text-lg">{p.caption}</p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-lav px-4 text-sm font-bold"><Flame size={16} />{plural(p.likesCount, 'hype')}</span>
          <button type="button" aria-expanded={comments} onClick={() => setComments(!comments)} disabled={p.commentsCount === 0}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-bold enabled:hover:border-ink disabled:text-mute">
            <MessageCircle size={16} />{plural(p.commentsCount, 'comment')}
          </button>
        </div>
        {comments && <Comments postId={p.postId} />}
      </Card>
    </li>
  )
}

function Comments({ postId }: { postId: string }) {
  const gymId = useGymId()
  const key = ['post-comments', postId]
  const list = useQuery({ queryKey: key, queryFn: ({ signal }) => request<Page<PostComment>>(`/posts/${postId}/comments`, { signal, query: { limit: 50 } }) })
  const remove = useWrite<string, void>({ run: (id) => request(`/comments/${id}`, { method: 'DELETE' }), refresh: [key, [...gymKey(gymId), 'posts']], done: 'Comment removed' })
  if (list.error) return <ErrorBox error={list.error} onRetry={list.refetch} />
  if (!list.data) return <Spinner />
  return (
    <ul className="space-y-3 border-t border-line/70 pt-3">
      {list.data.items.map((c) => (
        <li key={c.commentId} className="group flex items-start gap-3">
          <Avatar name={c.author.name} url={c.author.avatarUrl} size={32} />
          <div className="min-w-0 flex-1">
            <p className="text-sm"><span className="font-bold">{c.isMine ? 'You' : (c.author.name ?? c.author.username ?? 'Member')}</span> <span className="text-mute">{fullDate(c.createdAt)}</span></p>
            <p className="break-words">{c.body}</p>
          </div>
          {c.canDelete && <IconButton icon={Trash2} label="Remove comment" className="opacity-60 group-hover:opacity-100" onClick={() => remove.mutate(c.commentId)} />}
        </li>
      ))}
      {list.data.nextCursor && <li className="text-sm text-mute">Showing the first 50 comments.</li>}
    </ul>
  )
}

function Compose({ open, onClose }: { open: boolean; onClose: () => void }) {
  const gymId = useGymId()
  const gym = useGym().data
  const [caption, setCaption] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) { setCaption(''); setFile(null); setError(undefined) } }, [open])
  useEffect(() => {
    if (!file) { setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  const send = useWrite<void, FeedPost>({
    run: async () => {
      const photo = file ? await uploadPhoto(file, 'POST') : undefined
      return request(gymPath(gymId, '/posts'), { method: 'POST', body: { id: crypto.randomUUID(), ...(caption.trim() ? { caption: caption.trim() } : {}), ...(photo ? { photo } : {}) } })
    },
    refresh: [[...gymKey(gymId), 'posts']], done: 'Posted to every member\'s feed', onDone: onClose,
    onFail: (e) => { const f = fieldErrors(e); if (f.caption) { setError(f.caption); return true } },
  })
  return (
    <Modal open={open} onClose={onClose} title={`Post as ${gym?.name ?? 'your gym'}`}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault()
        if (!caption.trim() && !file) { setError('Write something or add a photo.'); return }
        send.mutate()
      }}>
        <TextArea label="Caption" autoFocus rows={4} maxLength={MAX_CAPTION} value={caption} onChange={(e) => { setCaption(e.target.value); setError(undefined) }} error={error}
          hint={`${caption.length}/${MAX_CAPTION}`} placeholder="New squat racks are in!" />
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(undefined); e.target.value = '' }} />
        {preview
          ? <div className="relative"><img src={preview} alt="The photo to post" className="max-h-72 w-full rounded-3xl object-cover" /><IconButton icon={X} label="Remove the photo" className="absolute right-3 top-3" onClick={() => setFile(null)} /></div>
          : <Button variant="light" icon={ImagePlus} onClick={() => input.current?.click()}>Add a photo</Button>}
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" icon={Send} busy={send.isPending}>Post</Button></div>
      </form>
    </Modal>
  )
}
