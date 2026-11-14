import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { orgApi } from '../api'
import { useAuth } from './AuthContext'
import type { Membership, MembershipRole, Organization } from '../types'

const ORG_KEY = 'op_active_org'

type OrgContextValue = {
  organizations: Organization[]
  memberships: Membership[]
  organization: Organization | null
  role: MembershipRole | null
  loading: boolean
  setOrganizationId: (id: number) => void
  refreshOrgs: () => Promise<void>
}

const OrgContext = createContext<OrgContextValue | null>(null)

export function OrgProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [orgId, setOrgId] = useState<number | null>(() => {
    const raw = localStorage.getItem(ORG_KEY)
    return raw ? Number(raw) : null
  })

  const orgsQuery = useQuery({
    queryKey: ['organizations', user?.id],
    queryFn: orgApi.list,
    enabled: Boolean(user),
  })

  const membershipsQuery = useQuery({
    queryKey: ['my-memberships', user?.id],
    queryFn: orgApi.myMemberships,
    enabled: Boolean(user),
  })

  const organizations = orgsQuery.data ?? []
  const memberships = membershipsQuery.data ?? []

  useEffect(() => {
    if (!organizations.length) return
    const exists = organizations.some((o) => o.id === orgId)
    if (!exists) {
      const next = organizations[0].id
      setOrgId(next)
      localStorage.setItem(ORG_KEY, String(next))
    }
  }, [organizations, orgId])

  const setOrganizationId = useCallback((id: number) => {
    setOrgId(id)
    localStorage.setItem(ORG_KEY, String(id))
  }, [])

  const refreshOrgs = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['organizations'] }),
      queryClient.invalidateQueries({ queryKey: ['my-memberships'] }),
    ])
  }, [queryClient])

  const organization = organizations.find((o) => o.id === orgId) ?? null
  const role =
    memberships.find((m) => m.organization === organization?.id)?.role ?? null

  const value = useMemo(
    () => ({
      organizations,
      memberships,
      organization,
      role,
      loading: orgsQuery.isLoading || membershipsQuery.isLoading,
      setOrganizationId,
      refreshOrgs,
    }),
    [
      organizations,
      memberships,
      organization,
      role,
      orgsQuery.isLoading,
      membershipsQuery.isLoading,
      setOrganizationId,
      refreshOrgs,
    ],
  )

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>
}

export function useOrg() {
  const ctx = useContext(OrgContext)
  if (!ctx) throw new Error('useOrg must be used within OrgProvider')
  return ctx
}
