import { useState } from 'react'
import type { Gym, Timings } from '@shared/types.ts'
import { fieldErrors, queryClient, request, useWrite } from '../api'
import { checkDetails, checkPlace, checkTimings, detailsBody, detailsOf, DetailsFields, placeBody, placeOf, PlaceFields, TimingsEditor } from '../gymForm'
import { chooseGym, go } from '../lib'
import { Button, Card, H2, Head } from '../ui'

export default function CreateGym({ intro }: { intro?: string }) {
  const [details, setDetails] = useState(detailsOf())
  const [place, setPlace] = useState(placeOf())
  const [timings, setTimings] = useState<Timings>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const create = useWrite<Record<string, unknown>, Gym>({
    run: (body) => request('/gyms', { method: 'POST', body }),
    done: (g) => `${g.name} is ready. Your free trial has started.`,
    onDone: async (g) => { chooseGym(g.id); await queryClient.invalidateQueries({ queryKey: ['me'] }); go('/gym') },
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const submit = () => {
    const t = checkTimings(timings)
    const e = { ...checkDetails(details), ...checkPlace(place), ...(t ? { timings: t } : {}) }
    setErrors(e)
    if (Object.keys(e).length) { window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    const d = detailsBody(details)
    create.mutate({
      name: d.name, city: d.city, ...placeBody(place),
      ...(d.description && { description: d.description }), ...(d.address && { address: d.address }), ...(d.state && { state: d.state }), ...(d.pincode && { pincode: d.pincode }),
      ...(Object.keys(timings).length && { timings }),
    })
  }
  return (
    <>
      <Head title="Create your gym" sub={intro ?? 'Add another gym. You can own up to 3.'} />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <Card><H2>Details</H2><DetailsFields v={details} set={setDetails} errors={errors} /></Card>
        <Card><H2>Location</H2><PlaceFields v={place} set={setPlace} errors={errors} /></Card>
        <Card><H2>Opening hours</H2><p className="mb-3 text-sm text-mute">Optional. Members see them in the app.</p><TimingsEditor v={timings} set={setTimings} error={errors.timings} /></Card>
        <p className="text-sm text-mute">Add photos, holidays and fee plans after the gym is created.</p>
        <div className="flex justify-end"><Button type="submit" busy={create.isPending}>Create gym</Button></div>
      </form>
    </>
  )
}
