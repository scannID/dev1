import { type ChangeEvent, useRef, useState } from 'react'
import { Check, ChevronsUpDown, ImagePlus, LogOut } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Business } from '../api/types'
import { resizeImageFile } from '../lib/resizeImage'

export function SidebarProfile({
  business,
  businesses,
  businessName,
  logoUrl,
  onLogoUpload,
  logoUploading,
  staffMode,
  staffName,
  onSelectBranch,
  onLogoutRequest,
}: {
  business: Business
  businesses: Business[]
  businessName: string
  logoUrl?: string | null
  onLogoUpload: (dataUrl: string) => Promise<void>
  logoUploading?: boolean
  staffMode: boolean
  staffName: string | null
  onSelectBranch: (businessId: string) => void | Promise<void>
  onLogoutRequest: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const initials = businessName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  const branchLabel = business.branchLabel || business.name || 'Branch'
  const canSwitchBranches = !staffMode && businesses.length > 1

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose an image file (PNG, JPG, or WebP).')
      return
    }
    // Allow up to 15MB raw — resizeImageFile always outputs a small 256×256 JPEG
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Image must be under 15MB.')
      return
    }
    setUploadError(null)

    try {
      const dataUrl = await resizeImageFile(file)
      // Sanity check on the output (should never exceed ~80KB as a 256px JPEG)
      if (dataUrl.length > 200_000) {
        setUploadError('Could not compress that image small enough. Try a different file.')
        return
      }
      await onLogoUpload(dataUrl)
    } catch {
      setUploadError('Could not process that image. Try another file.')
    }
  }

  return (
    <div className="sidebar-profile">
      <button
        type="button"
        className="sidebar-profile-avatar"
        style={logoUrl ? undefined : { background: business.accent }}
        title="Tap to upload your logo"
        aria-label="Upload business logo"
        disabled={logoUploading || staffMode}
        onClick={() => inputRef.current?.click()}
      >
        {logoUrl ? (
          <img src={logoUrl} alt="" className="sidebar-profile-avatar-img" />
        ) : (
          initials
        )}
        {!staffMode ? (
          <span className="sidebar-profile-avatar-badge" aria-hidden="true">
            <ImagePlus size={10} />
          </span>
        ) : null}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        onChange={handleFileChange}
        disabled={logoUploading || staffMode}
      />
      <div className="sidebar-profile-info">
        <strong>{businessName}</strong>
        <span className="sidebar-profile-type">
          {staffMode
            ? `${branchLabel}${staffName ? ` · ${staffName}` : ''}`
            : branchLabel}
        </span>
        {uploadError ? <span className="sidebar-profile-error">{uploadError}</span> : null}
      </div>

      <div className="sidebar-profile-actions">
        {canSwitchBranches ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="sidebar-profile-branch"
                title="Switch branch"
                aria-label="Switch branch"
              >
                <ChevronsUpDown size={15} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" sideOffset={8} className="min-w-44">
              <DropdownMenuLabel>Branches</DropdownMenuLabel>
              {businesses.map((b) => {
                const label = `${b.branchLabel || b.name}${b.primary ? ' (Main)' : ''}`
                const active = b.id === business.id
                return (
                  <DropdownMenuItem
                    key={b.id}
                    onSelect={() => {
                      if (!active) void onSelectBranch(b.id)
                    }}
                  >
                    <span style={{ flex: 1 }}>{label}</span>
                    {active ? <Check size={14} /> : null}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        <button
          type="button"
          className="sidebar-profile-logout"
          title="Log out"
          onClick={onLogoutRequest}
        >
          <LogOut size={15} strokeWidth={1.15} />
        </button>
      </div>
    </div>
  )
}

