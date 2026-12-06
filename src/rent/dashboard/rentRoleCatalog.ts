export type RentPermissionId =
  | 'units:read'
  | 'units:manage'
  | 'tenants:manage'
  | 'rent:collect'
  | 'rent:waive'
  | 'maintenance:manage'
  | 'viewings:manage'
  | 'staff:manage'
  | 'accounting:read'
  | 'accounting:expense'
  | 'reports:read'
  | 'config:manage'

export type RentRoleDefinition = {
  id: string
  label: string
  description: string
  permissions: RentPermissionId[]
  /** Inviteable via staff form when true. */
  inviteable: boolean
  staffRole: string | null
}

export const RENT_PERMISSIONS: { id: RentPermissionId; label: string; group: string }[] = [
  { id: 'units:read', label: 'View units', group: 'Units' },
  { id: 'units:manage', label: 'Add & edit units', group: 'Units' },
  { id: 'tenants:manage', label: 'Assign / remove tenants', group: 'Tenants' },
  { id: 'rent:collect', label: 'Record rent payments', group: 'Rent' },
  { id: 'rent:waive', label: 'Waive or adjust charges', group: 'Rent' },
  { id: 'maintenance:manage', label: 'Handle maintenance', group: 'Ops' },
  { id: 'viewings:manage', label: 'Manage viewings', group: 'Ops' },
  { id: 'staff:manage', label: 'Invite staff & change roles', group: 'Staff' },
  { id: 'accounting:read', label: 'View accounting', group: 'Money' },
  { id: 'accounting:expense', label: 'Record expenses', group: 'Money' },
  { id: 'reports:read', label: 'View reports', group: 'Money' },
  { id: 'config:manage', label: 'Edit property config', group: 'Settings' },
]

const MANAGER_PERMS: RentPermissionId[] = [
  'units:read',
  'units:manage',
  'tenants:manage',
  'rent:collect',
  'rent:waive',
  'maintenance:manage',
  'viewings:manage',
  'staff:manage',
  'accounting:read',
  'accounting:expense',
  'reports:read',
  'config:manage',
]

export const RENT_ACCESS_LEVELS: RentRoleDefinition[] = [
  {
    id: 'OWNER_MANAGER',
    label: 'Owner / General Manager',
    description: 'Your login — full portfolio, staff invites, accounting, and reports. Not invited as staff.',
    inviteable: false,
    staffRole: null,
    permissions: MANAGER_PERMS,
  },
  {
    id: 'MANAGER',
    label: 'Property Manager',
    description: 'Runs one property — units, tenants, rent, maintenance, and staff. Same pattern as Branch Manager.',
    inviteable: true,
    staffRole: 'MANAGER',
    permissions: MANAGER_PERMS,
  },
  {
    id: 'COLLECTOR',
    label: 'Collector',
    description: 'Records rent payments and views outstanding balances.',
    inviteable: true,
    staffRole: 'COLLECTOR',
    permissions: ['units:read', 'rent:collect', 'accounting:read'],
  },
  {
    id: 'CARETAKER',
    label: 'Caretaker',
    description: 'Handles maintenance tickets and unit viewings.',
    inviteable: true,
    staffRole: 'CARETAKER',
    permissions: ['units:read', 'maintenance:manage', 'viewings:manage'],
  },
  {
    id: 'VIEWER',
    label: 'Viewer',
    description: 'Read-only access to units and reports.',
    inviteable: true,
    staffRole: 'VIEWER',
    permissions: ['units:read', 'accounting:read', 'reports:read'],
  },
]

export function formatRentRoleLabel(role: string) {
  return RENT_ACCESS_LEVELS.find((r) => r.id === role || r.staffRole === role)?.label ?? role
}
