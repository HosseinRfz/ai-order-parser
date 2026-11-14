import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { orderApi } from '../api'
import { ApiError } from '../api/client'
import { useOrg } from '../context/OrgContext'
import { OrderForm } from '../components/OrderForm'
import { ErrorBanner, PageHeader, Panel } from '../components/ui'

export function OrderNewPage() {
  const { organization } = useOrg()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  if (!organization) {
    return <ErrorBanner message="ابتدا یک فروشگاه بسازید یا انتخاب کنید." />
  }

  return (
    <div>
      <PageHeader title="سفارش دستی" subtitle="ثبت پیش‌نویس سفارش با اطلاعات خریدار و اقلام" />
      <Panel>
        <OrderForm
          organizationId={organization.id}
          submitLabel="ایجاد پیش‌نویس"
          onSubmit={async (values) => {
            try {
              const order = await orderApi.create(values)
              await queryClient.invalidateQueries({ queryKey: ['orders', organization.id] })
              navigate(`/orders/${order.id}`)
            } catch (err) {
              throw new Error(err instanceof ApiError ? err.message : 'ایجاد سفارش ناموفق بود.')
            }
          }}
        />
      </Panel>
    </div>
  )
}
