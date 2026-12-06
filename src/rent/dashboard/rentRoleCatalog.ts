/** Section permissions — 1:1 with sidebar, same idea as admin AdminPermission. */
export type RentPermission =
  | 'VIEW_OVERVIEW'
  | 'VIEW_PROPERTIES'
  | 'VIEW_TENANTS'
  | 'VIEW_RENT'
  | 'VIEW_QUERIES'
  | 'VIEW_LEASES'
  | 'VIEW_REPORTS'
  | 'VIEW_ACCOUNTING'
  | 'VIEW_STAFF'
  | 'VIEW_COLLECTIONS'
  | 'VIEW_CONFIG'

export type RentSidebarTab =
  | 'overview'
  | 'units'
  | 'tenants'
  | 'rent'
  | 'maintenance'
  | 'leases'
  | 'reports'
  | 'accounting'
  | 'staff'
  | 'collections'
  | 'config'

export const RENT_PERMISSION_META: Record<RentPermission, { label: string; group: string }> = {
  VIEW_OVERVIEW: { label: 'Overview', group: 'Portfolio' },
  VIEW_PROPERTIES: { label: 'Properties', group: 'Portfolio' },
  VIEW_TENANTS: { label: 'Tenants', group: 'Operations' },
  VIEW_RENT: { label: 'Rent', group: 'Operations' },
  VIEW_QUERIES: { label: 'Queries', group: 'Operations' },
  VIEW_LEASES: { label: 'Leases', group: 'Operations' },
  VIEW_COLLECTIONS: { label: 'Collections', group: 'Operations' },
  VIEW_REPORTS: { label: 'Reports', group: 'Money' },
  VIEW_ACCOUNTING: { label: 'Accounting', group: 'Money' },
  VIEW_STAFF: { label: 'Staff & roles', group: 'Settings' },
  VIEW_CONFIG: { label: 'Config', group: 'Settings' },
}

/** Permissions grantable when inviting staff (all sections). */
export const GRANTABLE_RENT_PERMISSIONS = Object.keys(RENT_PERMISSION_META) as RentPermission[]

export const RENT_TAB_PERMISSION: Record<RentSidebarTab, RentPermission> = {
  overview: 'VIEW_OVERVIEW',
  units: 'VIEW_PROPERTIES',
  tenants: 'VIEW_TENANTS',
  rent: 'VIEW_RENT',
  maintenance: 'VIEW_QUERIES',
  leases: 'VIEW_LEASES',
  reports: 'VIEW_REPORTS',
  accounting: 'VIEW_ACCOUNTING',
  staff: 'VIEW_STAFF',
  collections: 'VIEW_COLLECTIONS',
  config: 'VIEW_CONFIG',
}

/** Legacy role packs — used only when an access row has no stored permissions yet. */
export const RENT_ACCESS_LEVELS: {
  id: string
  label: string
  description: string
  inviteable: boolean
  permissions: RentPermission[]
}[] = [
  {
    id: 'OWNER_MANAGER',
    label: 'Owner / General Manager',
    description: 'Full access — your login.',
    inviteable: false,
    permissions: [...GRANTABLE_RENT_PERMISSIONS],
  },
  {
    id: 'MANAGER',
    label: 'Property Manager',
    description: 'Full day-to-day ops.',
    inviteable: false,
    permissions: [...GRANTABLE_RENT_PERMISSIONS],
  },
  {
    id: 'COLLECTOR',
    label: 'Collector',
    description: 'Rent and collections.',
    inviteable: false,
    permissions: ['VIEW_OVERVIEW', 'VIEW_PROPERTIES', 'VIEW_RENT', 'VIEW_ACCOUNTING', 'VIEW_COLLECTIONS'],
  },
  {
    id: 'CARETAKER',
    label: 'Caretaker',
    description: 'Queries / maintenance.',
    inviteable: false,
    permissions: ['VIEW_OVERVIEW', 'VIEW_PROPERTIES', 'VIEW_QUERIES'],
  },
  {
    id: 'VIEWER',
    label: 'Viewer',
    description: 'Read-only overview.',
    inviteable: false,
    permissions: ['VIEW_OVERVIEW', 'VIEW_PROPERTIES', 'VIEW_REPORTS', 'VIEW_ACCOUNTING'],
  },
  {
    id: 'OWNER',
    label: 'Owner',
    description: 'Passive owner view.',
    inviteable: false,
    permissions: ['VIEW_OVERVIEW', 'VIEW_PROPERTIES', 'VIEW_REPORTS', 'VIEW_ACCOUNTING'],
  },
]

export function formatRentRoleLabel(role: string) {
  return RENT_ACCESS_LEVELS.find((r) => r.id === role)?.label ?? role
}

export function permissionsForRole(role: string): RentPermission[] {
  return RENT_ACCESS_LEVELS.find((r) => r.id === role)?.permissions ?? ['VIEW_OVERVIEW', 'VIEW_PROPERTIES']
}

export function unionPermissionsFromPortfolio(
  entries: { role: string; permissions?: string[] | null }[],
): Set<RentPermission> {
  const set = new Set<RentPermission>()
  for (const e of entries) {
    const list =
      e.permissions && e.permissions.length > 0
        ? e.permissions
        : permissionsForRole(e.role)
    for (const p of list) {
      if (p in RENT_PERMISSION_META) set.add(p as RentPermission)
    }
  }
  if (set.size === 0) {
    set.add('VIEW_OVERVIEW')
    set.add('VIEW_PROPERTIES')
  }
  return set
}

export function canSeeTab(perms: Set<RentPermission>, tab: RentSidebarTab): boolean {
  return perms.has(RENT_TAB_PERMISSION[tab])
}
