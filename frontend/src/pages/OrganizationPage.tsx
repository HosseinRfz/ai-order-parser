import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { orgApi } from '../api'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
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
  SuccessBanner,
} from '../components/ui'
import type { MembershipRole } from '../types'

export function OrganizationPage() {
  const { user } = useAuth()
  const { organization, role, refreshOrgs, setOrganizationId, organizations } = useOrg()
  const queryClient = useQueryClient()
  const isFoundingOwner =
    Boolean(user && organization?.created_by && user.id === organization.created_by)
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
  const [orgSuccess, setOrgSuccess] = useState('')
  const [memberForm, setMemberForm] = useState<{ username: string; role: MembershipRole }>({
    username: '',
    role: 'STAFF',
  })
  const [memberError, setMemberError] = useState('')
  const [memberSuccess, setMemberSuccess] = useState('')
  const [teamError, setTeamError] = useState('')
  const [teamSuccess, setTeamSuccess] = useState('')
  const [busyMemberId, setBusyMemberId] = useState<number | null>(null)
  const [savedMemberId, setSavedMemberId] = useState<number | null>(null)
  const [roleDrafts, setRoleDrafts] = useState<Record<number, MembershipRole>>({})
  const [createOpen, setCreateOpen] = useState(!organizations.length)
  const [newOrgName, setNewOrgName] = useState('')
  const [createError, setCreateError] = useState('')
  const [createSuccess, setCreateSuccess] = useState('')
  const [creating, setCreating] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const orgSuccessTimer = useRef<number | null>(null)
  const teamSuccessTimer = useRef<number | null>(null)
  const memberSuccessTimer = useRef<number | null>(null)
  const savedMemberTimer = useRef<number | null>(null)

  function flashMessage(
    setter: (value: string) => void,
    message: string,
    timerRef: { current: number | null },
  ) {
    setter(message)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setter(''), 3500)
  }

  useEffect(() => {
    return () => {
      if (orgSuccessTimer.current) window.clearTimeout(orgSuccessTimer.current)
      if (teamSuccessTimer.current) window.clearTimeout(teamSuccessTimer.current)
      if (memberSuccessTimer.current) window.clearTimeout(memberSuccessTimer.current)
      if (savedMemberTimer.current) window.clearTimeout(savedMemberTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!organizations.length) setCreateOpen(true)
  }, [organizations.length])

  const membersQuery = useQuery({
    queryKey: ['memberships', organization?.id],
    queryFn: () => orgApi.memberships(organization!.id),
    enabled: Boolean(organization && canManageTeam(role)),
  })

  useEffect(() => {
    const members = membersQuery.data
    if (!members) return
    const next: Record<number, MembershipRole> = {}
    for (const m of members) next[m.id] = m.role
    setRoleDrafts(next)
  }, [membersQuery.data])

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
      flashMessage(setOrgSuccess, 'تغییرات فروشگاه ذخیره شد.', orgSuccessTimer)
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
      flashMessage(setMemberSuccess, 'عضو جدید با موفقیت اضافه شد.', memberSuccessTimer)
    },
  })

  async function createStore(e: FormEvent) {
    e.preventDefault()
    setCreateError('')
    setCreateSuccess('')
    setCreating(true)
    try {
      const org = await orgApi.create({ name: newOrgName.trim() })
      await refreshOrgs()
      setOrganizationId(org.id)
      setNewOrgName('')
      setCreateOpen(false)
      flashMessage(
        setCreateSuccess,
        `فروشگاه «${org.name}» ساخته شد و فعال است.`,
        orgSuccessTimer,
      )
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'ساخت فروشگاه ناموفق بود.')
    } finally {
      setCreating(false)
    }
  }

  function openCreateStore() {
    setCreateError('')
    setNewOrgName('')
    setCreateOpen(true)
  }

  function closeCreateStore() {
    setCreateError('')
    setNewOrgName('')
    setCreateOpen(false)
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
        <div className="flex items-end gap-2">
          {organizations.length > 0 ? (
            <Button type="button" variant="secondary" onClick={closeCreateStore} disabled={creating}>
              انصراف
            </Button>
          ) : null}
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
          شما عضو {toFaDigits(organizations.length)} فروشگاه هستید. تا زمان ایجاد فروشگاه جدید،
          اطلاعات فروشگاه فعلی نمایش داده نمی‌شود.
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
        subtitle={
          createOpen
            ? 'ساخت فروشگاه جدید'
            : 'اطلاعات فروشگاه، نقش‌ها و عضویت‌ها'
        }
        actions={
          createOpen ? (
            <Button variant="secondary" onClick={closeCreateStore}>
              بازگشت به فروشگاه فعلی
            </Button>
          ) : (
            <Button variant="secondary" onClick={openCreateStore}>
              فروشگاه جدید
            </Button>
          )
        }
      />

      {createOpen ? createPanel : null}

      {!createOpen && createSuccess ? (
        <div className="mb-4">
          <SuccessBanner message={createSuccess} />
        </div>
      ) : null}

      {!createOpen ? (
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
              setOrgSuccess('')
              try {
                await updateOrgMutation.mutateAsync()
              } catch (err) {
                setOrgError(err instanceof ApiError ? err.message : 'ذخیره ناموفق بود.')
              }
            }}
          >
            {orgError ? <ErrorBanner message={orgError} /> : null}
            {orgSuccess ? <SuccessBanner message={orgSuccess} /> : null}
            <Input
              label="نام"
              value={orgForm.name}
              onChange={(e) => {
                setOrgSuccess('')
                setOrgForm((f) => ({ ...f, name: e.target.value }))
              }}
              disabled={!canManageTeam(role)}
              required
            />
            <Input
              label="ایمیل"
              value={orgForm.email}
              onChange={(e) => {
                setOrgSuccess('')
                setOrgForm((f) => ({ ...f, email: e.target.value }))
              }}
              disabled={!canManageTeam(role)}
            />
            <Input
              label="تلفن"
              value={orgForm.phone}
              onChange={(e) => {
                setOrgSuccess('')
                setOrgForm((f) => ({ ...f, phone: e.target.value }))
              }}
              disabled={!canManageTeam(role)}
            />
            <Input
              label="وب‌سایت یا فروشگاه آنلاین"
              placeholder="www.chdn.ir"
              value={orgForm.website}
              onChange={(e) => {
                setOrgSuccess('')
                setOrgForm((f) => ({ ...f, website: e.target.value }))
              }}
              disabled={!canManageTeam(role)}
            />
            {canManageTeam(role) ? (
              <Button type="submit" disabled={updateOrgMutation.isPending}>
                {updateOrgMutation.isPending
                  ? 'در حال ذخیره…'
                  : orgSuccess
                    ? 'ذخیره شد'
                    : 'ذخیره تغییرات'}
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
              {teamError ? (
                <div className="mb-3">
                  <ErrorBanner message={teamError} />
                </div>
              ) : null}
              {teamSuccess ? (
                <div className="mb-3">
                  <SuccessBanner message={teamSuccess} />
                </div>
              ) : null}

              {role === 'OWNER' ? (
                <p className="mb-3 text-xs leading-6 text-ink-soft">
                  به‌عنوان مالک می‌توانید نقش مدیر و کارمند را تغییر دهید یا آن‌ها را حذف کنید.
                  {isFoundingOwner
                    ? ' چون سازنده فروشگاه هستید، نقش سایر مالک‌ها را هم می‌توانید به مدیر یا کارمند تغییر دهید.'
                    : ''}
                </p>
              ) : (
                <p className="mb-3 text-xs leading-6 text-ink-soft">
                  به‌عنوان مدیر فقط می‌توانید کارمند را حذف کنید. تغییر نقش مدیران با مالک است.
                </p>
              )}

              {(membersQuery.data ?? []).length === 0 ? (
                <EmptyState title="عضوی یافت نشد" />
              ) : (
                <ul className="mb-5 space-y-2">
                  {(membersQuery.data ?? []).map((m) => {
                    const canEditNonOwner = role === 'OWNER' && m.role !== 'OWNER'
                    const canEditOtherOwner =
                      isFoundingOwner &&
                      m.role === 'OWNER' &&
                      m.user !== user?.id
                    const canEditRole = canEditNonOwner || canEditOtherOwner
                    const canRemove =
                      m.role !== 'OWNER' &&
                      (role === 'OWNER' || (role === 'ADMIN' && m.role === 'STAFF'))
                    const displayName =
                      m.first_name || m.last_name
                        ? `${m.first_name} ${m.last_name}`.trim()
                        : m.username

                    return (
                      <li
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-mist px-3 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold">{displayName}</div>
                          <div className="text-xs text-ink-soft">
                            @{m.username} · {m.email || 'بدون ایمیل'}
                            {organization?.created_by === m.user ? ' · سازنده فروشگاه' : ''}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {canEditRole ? (
                            <>
                              <label className="flex items-center gap-2">
                                <span className="text-xs text-ink-soft">نقش</span>
                                <select
                                  className="rounded-xl border border-line bg-panel px-3 py-2 text-sm text-ink outline-none focus:border-sage focus:ring-4 focus:ring-sage/15"
                                  value={roleDrafts[m.id] ?? m.role}
                                  disabled={busyMemberId === m.id}
                                  onChange={(e) => {
                                    const nextRole = e.target.value as MembershipRole
                                    setRoleDrafts((prev) => ({ ...prev, [m.id]: nextRole }))
                                  }}
                                >
                                  {canEditOtherOwner ? (
                                    <option value="OWNER">مالک</option>
                                  ) : null}
                                  <option value="ADMIN">مدیر</option>
                                  <option value="STAFF">کارمند</option>
                                </select>
                              </label>
                              <Button
                                className="px-3 py-1.5 text-xs"
                                disabled={
                                  busyMemberId === m.id ||
                                  (roleDrafts[m.id] ?? m.role) === m.role
                                }
                                onClick={async () => {
                                  const nextRole = roleDrafts[m.id] ?? m.role
                                  if (nextRole === m.role) return
                                  setTeamError('')
                                  setTeamSuccess('')
                                  setBusyMemberId(m.id)
                                  try {
                                    await orgApi.updateRole(m.id, nextRole)
                                    await queryClient.invalidateQueries({
                                      queryKey: ['memberships', organization.id],
                                    })
                                    await refreshOrgs()
                                    setSavedMemberId(m.id)
                                    if (savedMemberTimer.current) {
                                      window.clearTimeout(savedMemberTimer.current)
                                    }
                                    savedMemberTimer.current = window.setTimeout(
                                      () => setSavedMemberId(null),
                                      2500,
                                    )
                                    flashMessage(
                                      setTeamSuccess,
                                      `نقش ${displayName} به‌روز شد.`,
                                      teamSuccessTimer,
                                    )
                                  } catch (err) {
                                    setTeamError(
                                      err instanceof ApiError
                                        ? err.message
                                        : 'تغییر نقش ناموفق بود.',
                                    )
                                  } finally {
                                    setBusyMemberId(null)
                                  }
                                }}
                              >
                                {busyMemberId === m.id
                                  ? '…'
                                  : savedMemberId === m.id
                                    ? 'ثبت شد'
                                    : 'ثبت تغییرات'}
                              </Button>
                            </>
                          ) : (
                            <Badge tone={m.role === 'OWNER' ? 'warn' : 'neutral'}>
                              {roleLabel[m.role]}
                            </Badge>
                          )}
                          {canRemove ? (
                            <Button
                              variant="danger"
                              className="px-3 py-1.5 text-xs"
                              disabled={busyMemberId === m.id}
                              onClick={async () => {
                                const roleName = roleLabel[m.role]
                                if (
                                  !window.confirm(
                                    `${displayName} با نقش «${roleName}» حذف شود؟`,
                                  )
                                ) {
                                  return
                                }
                                setTeamError('')
                                setBusyMemberId(m.id)
                                try {
                                  await orgApi.removeMember(m.id)
                                  await queryClient.invalidateQueries({
                                    queryKey: ['memberships', organization.id],
                                  })
                                  await refreshOrgs()
                                } catch (err) {
                                  setTeamError(
                                    err instanceof ApiError
                                      ? err.message
                                      : 'حذف عضو ناموفق بود.',
                                  )
                                } finally {
                                  setBusyMemberId(null)
                                }
                              }}
                            >
                              حذف
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}

              <form
                className="space-y-3 border-t border-line pt-4"
                onSubmit={async (e) => {
                  e.preventDefault()
                  setMemberError('')
                  setMemberSuccess('')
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
                {memberSuccess ? <SuccessBanner message={memberSuccess} /> : null}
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
      ) : null}

      {!createOpen && role === 'OWNER' && organization ? (
        <Panel className="mt-6 border-danger/25">
          <h2 className="text-lg font-bold text-danger">حذف فروشگاه</h2>
          <p className="mt-2 text-sm leading-7 text-ink-soft">
            با حذف فروشگاه «{organization.name}»، همه سفارش‌ها، محصولات، اعضا و یکپارچه‌سازی‌های
            مرتبط برای همیشه پاک می‌شوند. این کار قابل بازگشت نیست.
          </p>
          {deleteError ? (
            <div className="mt-3">
              <ErrorBanner message={deleteError} />
            </div>
          ) : null}
          <div className="mt-4">
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={async () => {
                const ok = window.confirm(
                  `فروشگاه «${organization.name}» حذف شود؟ همه داده‌های مرتبط پاک می‌شوند و قابل بازگشت نیست.`,
                )
                if (!ok) return
                setDeleteError('')
                setDeleting(true)
                const deletedId = organization.id
                try {
                  await orgApi.remove(deletedId)
                  await queryClient.invalidateQueries({ queryKey: ['orders', deletedId] })
                  await queryClient.invalidateQueries({ queryKey: ['products', deletedId] })
                  await queryClient.invalidateQueries({
                    queryKey: ['memberships', deletedId],
                  })
                  await refreshOrgs()
                  const remaining = organizations.filter((o) => o.id !== deletedId)
                  if (remaining.length) {
                    setOrganizationId(remaining[0].id)
                    setCreateOpen(false)
                  } else {
                    setCreateOpen(true)
                  }
                } catch (err) {
                  setDeleteError(
                    err instanceof ApiError ? err.message : 'حذف فروشگاه ناموفق بود.',
                  )
                } finally {
                  setDeleting(false)
                }
              }}
            >
              {deleting ? 'در حال حذف…' : 'حذف این فروشگاه'}
            </Button>
          </div>
        </Panel>
      ) : null}
    </div>
  )
}
