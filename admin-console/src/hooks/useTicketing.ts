import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../api/services'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import type { AdminTicket, CreatedEventSummary, TicketAnalytics } from '../api/types'

export function useTicketing() {
  const [createdEvents, setCreatedEvents] = useState<CreatedEventSummary[]>([])
  const [analytics, setAnalytics] = useState<TicketAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (search?: string, silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const [events, analyticsData] = await Promise.all([
        adminApi.tickets.listCreatedEvents(search),
        adminApi.tickets.getAnalytics(),
      ])
      setCreatedEvents(events)
      setAnalytics(analyticsData)
    } catch (err) {
      if (!silent) {
        setCreatedEvents([])
        setAnalytics(null)
        setError(err instanceof Error ? err.message : 'Failed to load ticketing data')
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh(undefined, false)
  }, [refresh])

  useAutoRefresh(() => void refresh(undefined, true), 15000)

  return { createdEvents, analytics, loading, error, refresh: (search?: string) => refresh(search, false) }
}

export async function loadEventTickets(eventName: string): Promise<AdminTicket[]> {
  return adminApi.tickets.list(eventName)
}

export default useTicketing
