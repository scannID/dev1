import type { Business } from '../api/types'

export const REQUIRED_FIELD_MESSAGE = 'Please fill out this field.'

export const emptyBusiness: Business = {
  id: '',
  merchantId: '',
  qrToken: '',
  name: '',
  ownerName: '',
  phone: '',
  type: 'Restaurant',
  tableLabel: 'Location',
  paymentReference: '',
  accent: '#2563eb',
  items: [],
}
