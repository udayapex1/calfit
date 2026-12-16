import { router } from 'expo-router'
import { useState } from 'react'

import { requestPhoneCode, verifyPhone } from '@/api/auth'
import { errorText, hasCode } from '@/api/errors'
import { useWrite } from '@/api/query'
import { CodeEntry } from '@/components/CodeEntry'
import { Field, useForm } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui'
import { formatPhone, toIndianPhone } from '@/lib/format'
import { phone } from '@/lib/validate'
import { toast } from '@/state/toast'

/** Optional: adds a mobile number, confirmed with a code. Gym invitations made for the number then show up. Set once. */
export default function VerifyPhone() {
  const [sent, setSent] = useState<{ phone: string; wait: number }>()
  const form = useForm({ phone: '' }, { phone })
  const send = useWrite({
    run: requestPhoneCode,
    onDone: (r, number) => setSent({ phone: number, wait: r.resendAfterSeconds }),
    onFail: (e) => {
      // The last code to this number still works, so let the person enter it.
      const number = toIndianPhone(form.values.phone)
      if (hasCode(e, 'OTP_RESEND_TOO_SOON') && number) { setSent({ phone: number, wait: 30 }); return true }
      form.setError('phone', errorText(e))
      return true
    },
  })
  const submit = () => {
    const number = toIndianPhone(form.values.phone)
    if (form.validate() && number) send.mutate(number)
  }
  const confirm = async (code: string) => {
    if (!sent) return
    const r = await verifyPhone(sent.phone, code)
    toast(r.linkedGyms > 0 ? `Number added. ${r.linkedGyms} gym invitation${r.linkedGyms > 1 ? 's' : ''} found.` : 'Number added.')
    router.back()
  }
  if (sent) {
    return (
      <Screen back title="Enter your code" sub={`We sent 6 digits to ${formatPhone(sent.phone)}.`}>
        <CodeEntry verify={confirm} resend={() => requestPhoneCode(sent.phone)} wait={sent.wait} action="Confirm number" />
        <Button label="Use another number" variant="light" onPress={() => setSent(undefined)} />
      </Screen>
    )
  }
  return (
    <Screen back title="Add your mobile number" sub="Optional. Gyms that added you by number can then find you, and fee reminders can reach you." footer={<Button label="Send code" busy={send.isPending} onPress={submit} />}>
      <Field label="Mobile number" prefix="+91" required {...form.bind('phone')} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="98765 43210" maxLength={16} returnKeyType="done" onSubmitEditing={submit} />
    </Screen>
  )
}
