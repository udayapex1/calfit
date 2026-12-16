import { Wallet } from 'lucide-react-native'
import { View } from 'react-native'

import { useMyFees } from '@/api/fees'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { FeeSummary, PaymentRow } from '@/features/fees/common'
import { rupees } from '@/lib/format'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'

export default function MyFees() {
  const gym = useCurrent()
  const query = useMyFees(gym?.gymId ?? '')
  return (
    <Screen back title="Your fees" sub={gym?.gymName} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Loaded query={query} height={180}>
        {(fees) => {
          if (!fees.length) return <Empty icon={Wallet} title="No fees yet" text="Fees your gym adds for you, and every receipt, show up here." />
          const owed = fees.reduce((sum, f) => sum + f.balance, 0)
          return <>
            <Card tone={owed > 0 ? 'lemon' : 'mint'}><Text v="label">{owed > 0 ? 'To pay' : 'All paid'}</Text><Text v="display" num>{rupees(owed)}</Text>{owed > 0 && <Text v="small" c={color.inkSoft}>Pay your gym by cash or UPI. They record it and the receipt shows up here.</Text>}</Card>
            {fees.map((f) => <View key={f.feeId} style={{ gap: 8 }}><Card><FeeSummary fee={f} /></Card>{f.payments.map((p) => <PaymentRow key={p.paymentId} payment={p} />)}</View>)}
          </>
        }}
      </Loaded>
    </Screen>
  )
}
