import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { orgApi } from '../api'
import { ApiError } from '../api/client'
import { useOrg } from '../context/OrgContext'
import { canManageTeam, roleLabel, toFaDigits } from '../lib/format'
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  PageHeader,
  Panel,
  Select,
  Spinner,
} from '../components/ui'
import type { MembershipRole } from '../types'

export function OrganizationPage() {
  const { organization, role, refreshOrgs, setOrganizationId, organizations } = useOrg()
  const queryClient = useQueryClient()
  const [orgForm, setOrgForm] = useState({
    name: organization?.name ?? '',
    email: organization?.email ?? '',
    phone: organization?.phone ?? '',
    website: organization?.website ?? '',
  })

  useEffect(() => {
    if (!organization) return
    setOrgForm({
      name: organization.name,
      email: organization.email,
      phone: organization.phone,
      website: organization.website,
    })
  }, [organization])

  const [orgError, setOrgError] = useState('')
  const [memberForm, setMemberForm] = useState<{ username: string; role: MembershipRole }>({
    username: '',
    role: 'STAFF',
  })
  const [memberError, setMemberError] = useState('')
  const [createOpen, setCreateOpen] = useState(!organizations.length)
  const [newOrgName, setNewOrgName] = useState('')
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (!organizations.length) setCreateOpen(true)
  }, [organizations.length])

  const membersQuery = useQuery({
    queryKey: ['memberships', organization?.id],
    queryFn: () => orgApi.memberships(organization!.id),
    enabled: Boolean(organization && canManageTeam(role)),
  })

  const updateOrgMutation = useMutation({
    mutationFn: () => {
      const website = orgForm.website.trim()
      const normalizedWebsite =
        website && !/^[a-z][a-z0-9+.-]*:\/\//i.test(website)
          ? `https://${website}`
          : website
      return orgApi.update(organization!.id, {
        ...orgForm,
        website: normalizedWebsite,
      })
    },
    onSuccess: async () => {
      await refreshOrgs()
    },
  })

  const addMemberMutation = useMutation({
    mutationFn: () =>
      orgApi.addMember({
        username: memberForm.username.trim(),
        organization: organization!.id,
        role: memberForm.role,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['memberships', organization?.id] })
      setMemberForm({ username: '', role: 'STAFF' })
    },
  })

  async function createStore(e: FormEvent) {
    e.preventDefault()
    setCreateError('')
    setCreating(true)
    try {
      const org = await orgApi.create({ name: newOrgName.trim() })
      await refreshOrgs()
      setOrganizationId(org.id)
      setNewOrgName('')
      setCreateOpen(false)
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'ساخت فروشگاه ناموفق بود.')
    } finally {
      setCreating(false)
    }
  }

  const createPanel = (
    <Panel className="mb-6">
      <h2 className="mb-3 text-lg font-bold">ساخت فروشگاه جدید</h2>
      <p className="mb-4 text-sm leading-7 text-ink-soft">
        با ساخت فروشگاه، شما مالک آن می‌شوید و می‌توانید مدیر یا کارمند اضافه کنید.
      </p>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={createStore}>
        <Input
          className="flex-1"
          label="نام فروشگاه"
          value={newOrgName}
          onChange={(e) => setNewOrgName(e.target.value)}
          required
        />
        <div className="flex items-end">
          <Button type="submit" disabled={creating}>
            {creating ? 'در حال ایجاد…' : 'ایجاد فروشگاه'}
          </Button>
        </div>
      </form>
      {createError ? (
        <div className="mt-3">
          <ErrorBanner message={createError} />
        </div>
      ) : null}
      {organizations.length > 0 ? (
        <p className="mt-3 text-xs text-ink-soft">
          شما عضو {toFaDigits(organizations.length)} فروشگاه هستید.
        </p>
      ) : null}
    </Panel>
  )

  if (!organization) {
    return (
      <div>
        <PageHeader
          title="فروشگاه و تیم"
          subtitle="هنوز فروشگاهی ندارید؛ یکی بسازید یا منتظر دعوت مالک بمانید"
        />
        {createPanel}
        <Panel>
          <EmptyState
            title="فروشگاهی انتخاب نشده"
            description="پس از ساخت فروشگاه، سفارش‌ها و محصولات اینجا مدیریت می‌شوند."
          />
        </Panel>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="فروشگاه و تیم"
        subtitle="اطلاعات فروشگاه، نقش‌ها و عضویت‌ها"
        actions={
          <Button variant="secondary" onClick={() => setCreateOpen((v) => !v)}>
            {createOpen ? 'بستن' : 'فروشگاه جدید'}
          </Button>
        }
      />

      {createOpen ? createPanel : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">اطلاعات فروشگاه</h2>
            {role ? <Badge tone="info">{roleLabel[role]}</Badge> : null}
          </div>
          <form
            className="space-y-4"
            onSubmit={async (e: FormEvent) => {
              e.preventDefault()
              setOrgError('')
              try {
                await updateOrgMutation.mutateAsync()
              } catch (err) {
                setOrgError(err instanceof ApiError ? err.message : 'ذخیره ناموفق بود.')
              }
            }}
          >
            {orgError ? <ErrorBanner message={orgError} /> : null}
            <Input
              label="نام"
              value={orgForm.name}
              onChange={(e) => setOrgForm((f) => ({ ...f, name: e.target.value }))}
              disabled={!canManageTeam(role)}
              required
            />
            <Input
              label="ایمیل"
              value={orgForm.email}
              onChange={(e) => setOrgForm((f) => ({ ...f, email: e.target.value }))}
              disabled={!canManageTeam(role)}
            />
            <Input
              label="تلفن"
              value={orgForm.phone}
              onChange={(e) => setOrgForm((f) => ({ ...f, phone: e.target.value }))}
              disabled={!canManageTeam(role)}
            />
            <Input
              label="وب‌سایت یا فروشگاه آنلاین"
              placeholder="www.chdn.ir"
              value={orgForm.website}
              onChange={(e) => setOrgForm((f) => ({ ...f, website: e.target.value }))}
              disabled={!canManageTeam(role)}
            />
            {canManageTeam(role) ? (
              <Button type="submit" disabled={updateOrgMutation.isPending}>
                {updateOrgMutation.isPending ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
              </Button>
            ) : (
              <p className="text-xs text-ink-soft">
                فقط مدیر و مالک می‌توانند فروشگاه را ویرایش کنند.
              </p>
            )}
          </form>
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-bold">اعضای تیم</h2>
          {!canManageTeam(role) ? (
            <p className="text-sm leading-7 text-ink-soft">
              برای مشاهده و مدیریت اعضا به نقش مدیر یا مالک نیاز دارید. نقش فعلی شما:{' '}
              {role ? roleLabel[role] : '—'}.
            </p>
          ) : membersQuery.isLoading ? (
            <Spinner />
          ) : (
            <>
              {(membersQuery.data ?? []).length === 0 ? (
                <EmptyState title="عضوی یافت نشد" />
              ) : (
                <ul className="mb-5 space-y-2">
                  {(membersQuery.data ?? []).map((m) => (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist px-3 py-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold">
                          {m.first_name || m.last_name
                            ? `${m.first_name} ${m.last_name}`.trim()
                            : m.username}
                        </div>
                        <div className="text-xs text-ink-soft">
                          @{m.username} · {m.email || 'بدون ایمیل'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {role === 'OWNER' && m.role !== 'OWNER' ? (
                          <Select
                            value={m.role}
                            onChange={async (e) => {
                              try {
                                await orgApi.updateRole(m.id, e.target.value as MembershipRole)
                                await queryClient.invalidateQueries({
                                  queryKey: ['memberships', organization.id],
                                })
                              } catch (err) {
                                alert(err instanceof ApiError ? err.message : 'تغییر نقش ناموفق بود.')
                              }
                            }}
                          >
                            <option value="ADMIN">مدیر</option>
                            <option value="STAFF">کارمند</option>
                          </Select>
                        ) : (
                          <Badge tone={m.role === 'OWNER' ? 'warn' : 'neutral'}>
                            {roleLabel[m.role]}
                          </Badge>
                        )}
                        {m.role !== 'OWNER' ? (
                          <Button
                            variant="ghost"
                            className="!text-danger"
                            onClick={async () => {
                              if (!confirm('حذف این عضو؟')) return
                              try {
                                await orgApi.removeMember(m.id)
                                await queryClient.invalidateQueries({
                                  queryKey: ['memberships', organization.id],
                                })
                              } catch (err) {
                                alert(err instanceof ApiError ? err.message : 'حذف ناموفق بود.')
                              }
                            }}
                          >
                            حذف
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <form
                className="space-y-3 border-t border-line pt-4"
                onSubmit={async (e) => {
                  e.preventDefault()
                  setMemberError('')
                  try {
                    await addMemberMutation.mutateAsync()
                  } catch (err) {
                    setMemberError(err instanceof ApiError ? err.message : 'افزودن عضو ناموفق بود.')
                  }
                }}
              >
                <h3 className="font-bold">افزودن عضو</h3>
                <p className="text-xs text-ink-soft">
                  نام کاربری فردی را وارد کنید که قبلاً ثبت‌نام کرده است. مالک می‌تواند او را
                  به‌عنوان مدیر یا کارمند اضافه کند؛ مدیر فقط کارمند اضافه می‌کند.
                </p>
                {memberError ? <ErrorBanner message={memberError} /> : null}
                <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto]">
                  <Input
                    label="نام کاربری"
                    value={memberForm.username}
                    onChange={(e) => setMemberForm((f) => ({ ...f, username: e.target.value }))}
                    required
                    dir="ltr"
                  />
                  <Select
                    label="نقش"
                    value={memberForm.role}
                    onChange={(e) =>
                      setMemberForm((f) => ({ ...f, role: e.target.value as MembershipRole }))
                    }
                  >
                    {role === 'OWNER' ? <option value="ADMIN">مدیر</option> : null}
                    <option value="STAFF">کارمند</option>
                  </Select>
                  <div className="flex items-end">
                    <Button type="submit" disabled={addMemberMutation.isPending}>
                      افزودن
                    </Button>
                  </div>
                </div>
              </form>
            </>
          )}
        </Panel>
      </div>
    </div>
  )
}
