import { useState, type FormEvent } from 'react'
import { MoMoPhoneInput } from '../components/MoMoPhoneInput'
import { rentDashboardApi } from './api'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { RentProperty } from './types'

interface Props {
  /** Called with the newly created property on success. */
  onCreated: (property: RentProperty) => void
  /** Closes the modal without creating anything. */
  onClose: () => void
}

/**
 * Simple "Add property" modal — no stepper, no registration.
 * The user is already authenticated via Keycloak; this just creates
 * a property record linked to their account.
 */
export default function AddPropertyModal({ onCreated, onClose }: Props) {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [ownerMomo, setOwnerMomo] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  
  // Initial unit fields
  const [unitNumber, setUnitNumber] = useState('')
  const [unitFloor, setUnitFloor] = useState('')
  const [monthlyRent, setMonthlyRent] = useState('')
  const [bedrooms, setBedrooms] = useState('')
  const [bathrooms, setBathrooms] = useState('')
  const [amenities, setAmenities] = useState('')
  const [securityDepositRequired, setSecurityDepositRequired] = useState(false)
  
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (!name.trim()) { setError('Property name is required.'); return }
    if (!ownerName.trim()) { setError('Owner name is required.'); return }
    if (!ownerMomo.trim()) { setError('Owner MoMo number is required.'); return }
    if (!unitNumber.trim()) { setError('Unit number is required (at least one unit).'); return }
    if (!monthlyRent.trim() || isNaN(Number(monthlyRent))) { 
      setError('Monthly rent is required and must be a number.'); 
      return 
    }
    if (!bedrooms.trim() || isNaN(Number(bedrooms))) {
      setError('Number of bedrooms is required.')
      return
    }
    if (!bathrooms.trim() || isNaN(Number(bathrooms))) {
      setError('Number of bathrooms is required.')
      return
    }

    setSaving(true)
    let createdPropertyId: string | null = null
    
    try {
      // Create property
      console.log('Creating property...', {
        name: name.trim(),
        ownerName: ownerName.trim(),
        ownerMomo: ownerMomo.trim(),
      })
      const property = await rentDashboardApi.createProperty({
        name: name.trim(),
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        ownerName: ownerName.trim(),
        ownerMomo: ownerMomo.trim(),
        ownerEmail: ownerEmail.trim() || undefined,
      })
      console.log('Property created:', property)
      createdPropertyId = property.id
      
      // Create initial unit
      const finalAmenities = securityDepositRequired 
        ? (amenities.trim() ? amenities.trim() + ',[SECURITY_DEPOSIT_REQUIRED]' : '[SECURITY_DEPOSIT_REQUIRED]')
        : amenities.trim() || undefined
      
      console.log('Creating initial unit...', {
        propertyId: property.id,
        unitNumber: unitNumber.trim(),
        floor: unitFloor.trim() || undefined,
        monthlyAmount: Number(monthlyRent),
        bedrooms: Number(bedrooms),
        bathrooms: Number(bathrooms),
        amenities: finalAmenities,
      })
      const unit = await rentDashboardApi.addUnit(property.id, {
        unitNumber: unitNumber.trim(),
        floor: unitFloor.trim() || undefined,
        monthlyAmount: Number(monthlyRent),
        bedrooms: Number(bedrooms),
        bathrooms: Number(bathrooms),
        amenities: finalAmenities,
      })
      console.log('Unit created successfully:', unit)
      
      // Success - close modal and refresh
      onCreated(property)
    } catch (err) {
      console.error('Error creating property/unit:', err)
      
      // If property was created but unit failed, show specific error
      if (createdPropertyId) {
        setError(`Property created but unit creation failed: ${err instanceof Error ? err.message : 'Unknown error'}. Please add a unit manually.`)
        // Still call onCreated to refresh the list so user can see the property
        setTimeout(() => {
          onCreated({ id: createdPropertyId } as any)
        }, 2000)
      } else {
        setError(err instanceof Error ? err.message : 'Could not create property')
      }
    } finally {
      setSaving(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    padding: '10px 12px', fontSize: 14,
    border: '1.5px solid var(--border)', borderRadius: 8,
    background: 'var(--card)', color: 'var(--foreground)',
    width: '100%', boxSizing: 'border-box',
  }
  const labelStyle: React.CSSProperties = {
    fontSize: 13, fontWeight: 600, color: 'var(--foreground)', marginBottom: 4,
  }

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col gap-0 p-0">
        <SheetHeader className="border-b border-border px-6 py-4 pr-12 text-left">
          <SheetTitle className="text-lg font-bold">Add property</SheetTitle>
          <SheetDescription>Create a property and where rent money should go</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5" style={{ display: 'grid', gap: 14, alignContent: 'start' }} noValidate>
          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>Property name <span style={{ color: '#ef4444' }}>*</span></span>
            <input className="scanny-input" value={name} onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Nakawa Heights" required disabled={saving} style={inputStyle} />
          </label>

          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>Address <span style={{ fontSize: 11, color: 'var(--muted-foreground)', fontWeight: 400 }}>(optional)</span></span>
            <input className="scanny-input" value={address} onChange={(e) => setAddress(e.target.value)}
              placeholder="Street / area" disabled={saving} style={inputStyle} />
          </label>

          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>City <span style={{ fontSize: 11, color: 'var(--muted-foreground)', fontWeight: 400 }}>(optional)</span></span>
            <input className="scanny-input" value={city} onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Kampala" disabled={saving} style={inputStyle} />
          </label>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 4 }}>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--muted-foreground)', fontWeight: 600 }}>
              Owner details — where rent money goes
            </p>
          </div>

          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>Owner name <span style={{ color: '#ef4444' }}>*</span></span>
            <input className="scanny-input" value={ownerName} onChange={(e) => setOwnerName(e.target.value)}
              placeholder="e.g. Grace Namukasa" required disabled={saving} style={inputStyle} />
          </label>

          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>Owner MoMo number <span style={{ color: '#ef4444' }}>*</span></span>
            <MoMoPhoneInput
              value={ownerMomo}
              onChange={setOwnerMomo}
              placeholder="07XX XXX XXX — rent payments go here"
              required
              disabled={saving}
              inputClassName="scanny-input"
              inputStyle={inputStyle}
              aria-label="Owner MoMo number"
            />
          </label>

          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>
              Owner email <span style={{ fontSize: 11, color: 'var(--muted-foreground)', fontWeight: 400 }}>(optional)</span>
            </span>
            <input className="scanny-input" type="email" value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@email.com" disabled={saving} style={inputStyle} />
          </label>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 4 }}>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--muted-foreground)', fontWeight: 600 }}>
              Initial unit — at least one unit required
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
            <label style={{ display: 'grid' }}>
              <span style={labelStyle}>Unit number <span style={{ color: '#ef4444' }}>*</span></span>
              <input className="scanny-input" value={unitNumber} onChange={(e) => setUnitNumber(e.target.value)}
                placeholder="e.g. A1 or 101" required disabled={saving} style={inputStyle} />
            </label>

            <label style={{ display: 'grid' }}>
              <span style={labelStyle}>Floor</span>
              <input className="scanny-input" value={unitFloor} onChange={(e) => setUnitFloor(e.target.value)}
                placeholder="e.g. 1st" disabled={saving} style={inputStyle} />
            </label>
          </div>

          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>Monthly rent <span style={{ color: '#ef4444' }}>*</span></span>
            <input className="scanny-input" type="number" value={monthlyRent}
              onChange={(e) => setMonthlyRent(e.target.value)}
              placeholder="e.g. 500000" required disabled={saving} style={inputStyle} />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ display: 'grid' }}>
              <span style={labelStyle}>Bedrooms <span style={{ color: '#ef4444' }}>*</span></span>
              <input className="scanny-input" type="number" min="0" value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                placeholder="e.g. 2" required disabled={saving} style={inputStyle} />
            </label>

            <label style={{ display: 'grid' }}>
              <span style={labelStyle}>Bathrooms <span style={{ color: '#ef4444' }}>*</span></span>
              <input className="scanny-input" type="number" min="0" value={bathrooms}
                onChange={(e) => setBathrooms(e.target.value)}
                placeholder="e.g. 1" required disabled={saving} style={inputStyle} />
            </label>
          </div>

          <label style={{ display: 'grid' }}>
            <span style={labelStyle}>Amenities</span>
            <textarea 
              className="scanny-input" 
              value={amenities}
              onChange={(e) => setAmenities(e.target.value)}
              placeholder="WiFi, AC, Parking, Furnished, Balcony..." 
              disabled={saving} 
              style={{...inputStyle, minHeight: 70, resize: 'vertical', fontFamily: 'inherit'}} 
            />
          </label>

          <label 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 10, 
              padding: '12px 14px', 
              border: '1.5px solid var(--border)', 
              borderRadius: 8, 
              cursor: 'pointer', 
              background: securityDepositRequired ? 'color-mix(in srgb, #e86a17 8%, transparent)' : 'transparent' 
            }}
          >
            <input 
              type="checkbox" 
              checked={securityDepositRequired}
              onChange={(e) => setSecurityDepositRequired(e.target.checked)}
              disabled={saving}
              style={{ width: 18, height: 18, cursor: 'pointer', accentColor: '#e86a17' }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Security Deposit Required <span style={{ color: '#ef4444' }}>*</span></div>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
                One of the months a tenant pays is held as a security deposit — e.g. 5 months paid = 4 months rent + 1 month deposit.
                It is refunded when they vacate, minus any damage to the house. Shown on the vacant units page.
              </div>
            </div>
          </label>

          {error && <p className="scanny-error" role="alert" style={{ fontSize: 13 }}>{error}</p>}

          <button type="submit" disabled={saving} className="scanny-btn scanny-btn-primary"
            style={{ marginTop: 4 }}>
            {saving ? 'Creating property…' : 'Create property'}
          </button>
        </form>
      </SheetContent>
    </Sheet>
  )
}
