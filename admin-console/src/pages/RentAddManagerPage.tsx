import { useState } from 'react'
import { Building2, FileText, Landmark, Smartphone, UserRound, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { rentAdminApi } from '../api/services'
import type { AdminCreateRentManagerRequest } from '../api/types'

const EMPTY_FORM = {
  companyName: '',
  email: '',
  phone: '',
  contactName: '',
  nationalIdNumber: '',
  businessRegistrationNumber: '',
  businessAddress: '',
  city: '',
  payoutType: 'MOBILE_MONEY' as 'MOBILE_MONEY' | 'BANK_ACCOUNT',
  momoProvider: 'MTN',
  momoNumber: '',
  momoAccountName: '',
  bankName: '',
  bankAccountNumber: '',
  bankAccountName: '',
  bankBranch: '',
  commissionPercent: 0,
  kycNotes: '',
}

function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="admin-card" style={{ marginBottom: 16 }}>
      <div className="admin-card-header" style={{ alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              display: 'grid',
              placeItems: 'center',
              background: 'var(--muted)',
              color: 'var(--foreground)',
              flexShrink: 0,
            }}
          >
            {icon}
          </div>
          <div>
            <h3 style={{ margin: 0 }}>{title}</h3>
            <p style={{ margin: '4px 0 0' }}>{description}</p>
          </div>
        </div>
      </div>
      <div style={{ padding: '16px 20px 20px', display: 'grid', gap: 16 }}>{children}</div>
    </section>
  )
}

export default function RentAddManagerPage() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)

  function set<K extends keyof typeof EMPTY_FORM>(key: K, value: (typeof EMPTY_FORM)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function reset() {
    setForm(EMPTY_FORM)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!form.companyName.trim() || !form.email.trim() || !form.phone.trim()) {
      toast.error('Company name, login email, and phone are required')
      return
    }
    if (!form.nationalIdNumber.trim()) {
      toast.error('National ID (NIN) is required')
      return
    }
    if (!form.businessRegistrationNumber.trim()) {
      toast.error('Business Registration Number (BRN) is required — we only onboard registered companies')
      return
    }
    if (form.payoutType === 'MOBILE_MONEY' && !form.momoNumber.trim()) {
      toast.error('MoMo number is required for mobile money payout')
      return
    }
    if (
      form.payoutType === 'BANK_ACCOUNT' &&
      (!form.bankName.trim() || !form.bankAccountNumber.trim())
    ) {
      toast.error('Bank name and account number are required for bank payout')
      return
    }

    const payload: AdminCreateRentManagerRequest = {
      companyName: form.companyName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      contactName: form.contactName.trim() || undefined,
      nationalIdNumber: form.nationalIdNumber.trim(),
      businessRegistrationNumber: form.businessRegistrationNumber.trim(),
      businessAddress: form.businessAddress.trim() || undefined,
      city: form.city.trim() || undefined,
      payoutType: form.payoutType,
      momoProvider: form.payoutType === 'MOBILE_MONEY' ? form.momoProvider : undefined,
      momoNumber: form.payoutType === 'MOBILE_MONEY' ? form.momoNumber.trim() : undefined,
      momoAccountName:
        form.payoutType === 'MOBILE_MONEY'
          ? form.momoAccountName.trim() || form.companyName.trim()
          : undefined,
      bankName: form.payoutType === 'BANK_ACCOUNT' ? form.bankName.trim() : undefined,
      bankAccountNumber:
        form.payoutType === 'BANK_ACCOUNT' ? form.bankAccountNumber.trim() : undefined,
      bankAccountName:
        form.payoutType === 'BANK_ACCOUNT'
          ? form.bankAccountName.trim() || form.companyName.trim()
          : undefined,
      bankBranch: form.payoutType === 'BANK_ACCOUNT' ? form.bankBranch.trim() || undefined : undefined,
      commissionPercent: form.commissionPercent,
      kycNotes: form.kycNotes.trim() || undefined,
    }

    setSubmitting(true)
    try {
      const res = await rentAdminApi.createManager(payload)
      toast.success(
        res.inviteEmailSent
          ? `Manager account created. Attestation email sent to ${res.email}.`
          : res.message || `Manager account created for ${res.email}.`,
      )
      reset()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create property manager')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="admin-card" style={{ marginBottom: 16 }}>
        <div className="admin-card-header">
          <div>
            <h3>Property manager KYC</h3>
            <p>
              Onboard a property management company. We create their login credentials and email an
              attestation link so they can verify and set a password. They add properties after login.
            </p>
          </div>
        </div>
      </div>

      <Section
        icon={<Building2 size={16} />}
        title="Company details"
        description="Only URSB-registered companies — BRN is required"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="companyName">Company name *</Label>
            <Input
              id="companyName"
              value={form.companyName}
              onChange={(e) => set('companyName', e.target.value)}
              placeholder="e.g. Nakawa Property Ltd"
              required
              disabled={submitting}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="businessRegistrationNumber">Business Registration Number (BRN) *</Label>
            <Input
              id="businessRegistrationNumber"
              value={form.businessRegistrationNumber}
              onChange={(e) => set('businessRegistrationNumber', e.target.value.toUpperCase())}
              placeholder="URSB BRN"
              required
              disabled={submitting}
            />
            <p className="text-xs text-muted-foreground">
              We only work with legitimate registered companies. Enter the URSB BRN exactly as issued.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="businessAddress">Business address</Label>
            <Input
              id="businessAddress"
              value={form.businessAddress}
              onChange={(e) => set('businessAddress', e.target.value)}
              placeholder="Street / building / area"
              disabled={submitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              value={form.city}
              onChange={(e) => set('city', e.target.value)}
              placeholder="e.g. Kampala"
              disabled={submitting}
            />
          </div>
        </div>
      </Section>

      <Section
        icon={<UserRound size={16} />}
        title="Authorised contact"
        description="Person who will receive the login invite and act for the company"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="contactName">Contact person</Label>
            <Input
              id="contactName"
              value={form.contactName}
              onChange={(e) => set('contactName', e.target.value)}
              placeholder="Defaults to company name"
              disabled={submitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nationalIdNumber">National ID (NIN) *</Label>
            <Input
              id="nationalIdNumber"
              value={form.nationalIdNumber}
              onChange={(e) => set('nationalIdNumber', e.target.value.toUpperCase())}
              placeholder="e.g. CM90012…"
              required
              disabled={submitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Login email *</Label>
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="company@email.com"
              required
              disabled={submitting}
            />
            <p className="text-xs text-muted-foreground">
              Attestation email is sent here — verify account and set password.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone *</Label>
            <Input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="07XX XXX XXX"
              required
              disabled={submitting}
            />
          </div>
        </div>
      </Section>

      <Section
        icon={<Wallet size={16} />}
        title="Commission payout"
        description="Where their cut / commission share is sent"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Payout method *</Label>
            <Select
              value={form.payoutType}
              onValueChange={(v: 'MOBILE_MONEY' | 'BANK_ACCOUNT') => set('payoutType', v)}
              disabled={submitting}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MOBILE_MONEY">Mobile money</SelectItem>
                <SelectItem value="BANK_ACCOUNT">Bank account</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="commissionPercent">Commission share (%)</Label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Input
                id="commissionPercent"
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.commissionPercent}
                onChange={(e) =>
                  set('commissionPercent', Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                }
                className="w-24"
                disabled={submitting}
              />
              <span className="text-xs text-muted-foreground">
                {form.commissionPercent > 0
                  ? `Manager receives ${form.commissionPercent}% of the platform fee. Platform keeps ${100 - form.commissionPercent}%.`
                  : 'Platform keeps 100% of the platform fee (default).'}
              </span>
            </div>
          </div>
        </div>

        {form.payoutType === 'MOBILE_MONEY' ? (
          <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-border">
            <div className="space-y-2 sm:col-span-2" style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--muted-foreground)', fontSize: 12, fontWeight: 600 }}>
              <Smartphone size={14} /> Mobile money destination
            </div>
            <div className="space-y-2">
              <Label>Provider *</Label>
              <Select
                value={form.momoProvider}
                onValueChange={(v) => set('momoProvider', v)}
                disabled={submitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MTN">MTN</SelectItem>
                  <SelectItem value="AIRTEL">Airtel</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="momoNumber">MoMo number *</Label>
              <Input
                id="momoNumber"
                type="tel"
                value={form.momoNumber}
                onChange={(e) => set('momoNumber', e.target.value)}
                placeholder="07XX XXX XXX"
                required
                disabled={submitting}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="momoAccountName">Account name</Label>
              <Input
                id="momoAccountName"
                value={form.momoAccountName}
                onChange={(e) => set('momoAccountName', e.target.value)}
                placeholder="Defaults to company name"
                disabled={submitting}
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-border">
            <div className="space-y-2 sm:col-span-2" style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--muted-foreground)', fontSize: 12, fontWeight: 600 }}>
              <Landmark size={14} /> Bank account destination
            </div>
            <div className="space-y-2">
              <Label htmlFor="bankName">Bank name *</Label>
              <Input
                id="bankName"
                value={form.bankName}
                onChange={(e) => set('bankName', e.target.value)}
                placeholder="e.g. Stanbic Bank"
                required
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bankBranch">Branch</Label>
              <Input
                id="bankBranch"
                value={form.bankBranch}
                onChange={(e) => set('bankBranch', e.target.value)}
                placeholder="e.g. Crested Towers"
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bankAccountNumber">Account number *</Label>
              <Input
                id="bankAccountNumber"
                value={form.bankAccountNumber}
                onChange={(e) => set('bankAccountNumber', e.target.value)}
                placeholder="Account number"
                required
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bankAccountName">Account name</Label>
              <Input
                id="bankAccountName"
                value={form.bankAccountName}
                onChange={(e) => set('bankAccountName', e.target.value)}
                placeholder="Defaults to company name"
                disabled={submitting}
              />
            </div>
          </div>
        )}
      </Section>

      <Section
        icon={<FileText size={16} />}
        title="Internal notes"
        description="Optional KYC remarks for the admin team"
      >
        <div className="space-y-2">
          <Label htmlFor="kycNotes">Notes</Label>
          <Textarea
            id="kycNotes"
            value={form.kycNotes}
            onChange={(e) => set('kycNotes', e.target.value)}
            placeholder="Documents checked, referral source, special terms…"
            rows={4}
            disabled={submitting}
          />
        </div>
      </Section>

      <div
        className="admin-card"
        style={{
          padding: '14px 20px',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 8,
          position: 'sticky',
          bottom: 12,
          zIndex: 5,
        }}
      >
        <Button type="button" variant="outline" onClick={reset} disabled={submitting}>
          Clear form
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create manager account'}
        </Button>
      </div>
    </form>
  )
}
