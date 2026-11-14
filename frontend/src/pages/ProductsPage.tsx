import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { productApi } from '../api'
import { ApiError } from '../api/client'
import { useOrg } from '../context/OrgContext'
import {
  canManageCatalog,
  formatMoney,
  formatPriceInput,
  parsePriceInput,
  toFaDigits,
} from '../lib/format'
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  Modal,
  PageHeader,
  Panel,
  Spinner,
  Textarea,
} from '../components/ui'
import type { Product } from '../types'

const emptyForm = {
  name: '',
  description: '',
  sku: '',
  price: '',
  is_active: true,
}

export function ProductsPage() {
  const { organization, role } = useOrg()
  const queryClient = useQueryClient()
  const canManage = canManageCatalog(role)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')

  const orgId = organization?.id
  const productsQuery = useQuery({
    queryKey: ['products', orgId],
    queryFn: () => productApi.list(orgId!),
    enabled: Boolean(orgId),
  })

  const products = useMemo(
    () =>
      [...(productsQuery.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'fa')),
    [productsQuery.data],
  )

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!organization) throw new Error('فروشگاه انتخاب نشده است.')
      const payload = {
        organization: organization.id,
        name: form.name.trim(),
        description: form.description,
        sku: form.sku,
        price: parsePriceInput(form.price),
        is_active: form.is_active,
      }
      if (editing) return productApi.update(editing.id, payload)
      return productApi.create(payload)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products', orgId] })
      setOpen(false)
      setEditing(null)
      setForm(emptyForm)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => productApi.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products', orgId] })
    },
  })

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setError('')
    setOpen(true)
  }

  function openEdit(product: Product) {
    setEditing(product)
    setForm({
      name: product.name,
      description: product.description,
      sku: product.sku,
      price: formatPriceInput(product.price),
      is_active: product.is_active,
    })
    setError('')
    setOpen(true)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await saveMutation.mutateAsync()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ذخیره محصول ناموفق بود.')
    }
  }

  if (productsQuery.isLoading) return <Spinner />

  return (
    <div>
      <PageHeader
        title="کاتالوگ محصولات"
        subtitle="محصولات فروشگاه را اینجا مدیریت کنید"
        actions={
          canManage ? (
            <Button onClick={openCreate}>محصول جدید</Button>
          ) : (
            <Badge tone="info">فقط مشاهده — نقش شما کارمند است</Badge>
          )
        }
      />

      <Panel>
        {products.length === 0 ? (
          <EmptyState
            title="کاتالوگی وجود ندارد"
            description="اولین محصول فروشگاه را اضافه کنید."
            action={canManage ? <Button onClick={openCreate}>افزودن محصول</Button> : undefined}
          />
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="rounded-xl border border-line bg-field p-3 shadow-[0_1px_3px_rgba(11,31,36,0.05)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{product.name}</p>
                      {product.description ? (
                        <p className="mt-0.5 text-xs text-ink-soft line-clamp-2">
                          {product.description}
                        </p>
                      ) : null}
                    </div>
                    <Badge tone={product.is_active ? 'success' : 'neutral'}>
                      {product.is_active ? 'فعال' : 'غیرفعال'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm">{formatMoney(product.price)}</p>
                  <p className="mt-0.5 text-xs text-ink-soft" dir="ltr">
                    {product.sku || '—'}
                  </p>
                  {canManage ? (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-line/60 pt-3">
                      <Button
                        variant="secondary"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => openEdit(product)}
                      >
                        ویرایش
                      </Button>
                      <Button
                        variant="danger"
                        className="px-3 py-1.5 text-xs"
                        onClick={async () => {
                          if (!confirm(`حذف «${product.name}»؟`)) return
                          try {
                            await deleteMutation.mutateAsync(product.id)
                          } catch (err) {
                            alert(err instanceof ApiError ? err.message : 'حذف ناموفق بود.')
                          }
                        }}
                      >
                        حذف
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-right text-ink-soft">
                    <th className="pb-3 font-medium">نام</th>
                    <th className="pb-3 font-medium">SKU</th>
                    <th className="pb-3 font-medium">قیمت (ریال)</th>
                    <th className="pb-3 font-medium">وضعیت</th>
                    {canManage ? <th className="pb-3 font-medium">عملیات</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} className="border-b border-line/60 last:border-0">
                      <td className="py-3">
                        <div className="font-semibold">{product.name}</div>
                        {product.description ? (
                          <div className="text-xs text-ink-soft line-clamp-1">
                            {product.description}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3" dir="ltr">
                        {product.sku || '—'}
                      </td>
                      <td className="py-3">{formatMoney(product.price)}</td>
                      <td className="py-3">
                        <Badge tone={product.is_active ? 'success' : 'neutral'}>
                          {product.is_active ? 'فعال' : 'غیرفعال'}
                        </Badge>
                      </td>
                      {canManage ? (
                        <td className="py-3">
                          <div className="flex gap-2">
                            <Button variant="ghost" onClick={() => openEdit(product)}>
                              ویرایش
                            </Button>
                            <Button
                              variant="ghost"
                              className="!text-danger"
                              onClick={async () => {
                                if (!confirm(`حذف «${product.name}»؟`)) return
                                try {
                                  await deleteMutation.mutateAsync(product.id)
                                } catch (err) {
                                  alert(
                                    err instanceof ApiError ? err.message : 'حذف ناموفق بود.',
                                  )
                                }
                              }}
                            >
                              حذف
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="mt-4 text-xs text-ink-soft">{toFaDigits(products.length)} محصول</p>
      </Panel>

      <Modal
        open={open}
        title={editing ? 'ویرایش محصول' : 'محصول جدید'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <ErrorBanner message={error} /> : null}
          <Input
            label="نام"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <Textarea
            label="توضیحات"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="SKU"
              value={form.sku}
              onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              dir="ltr"
            />
            <Input
              label="قیمت (ریال)"
              value={form.price}
              onChange={(e) =>
                setForm((f) => ({ ...f, price: formatPriceInput(e.target.value) }))
              }
              required
              inputMode="decimal"
              dir="ltr"
            />
            <label className="flex items-center gap-2 pt-7 text-sm">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              فعال باشد
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              انصراف
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'در حال ذخیره…' : 'ذخیره'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
