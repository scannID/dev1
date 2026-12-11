import { useCallback, useEffect, useState } from 'react'
import { rentDashboardApi } from '../api'
import type { PlatformBroadcastItem } from '../types'

const POLL_MS = 60_000

export function usePropertyManagerBroadcasts(enabled = true) {
  const [broadcasts, setBroadcasts] = useState<PlatformBroadcastItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (silent = false) => {
    if (!enabled) return
    try {
      if (!silent) setLoading(true)
      setError(null)
      const data = await rentDashboardApi.listPlatformBroadcasts()
      setBroadcasts(data.broadcasts ?? [])
      setUnread(data.unread ?? 0)
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Failed to load announcements')
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) {
      setBroadcasts([])
      setUnread(0)
      return
    }
    void refresh(false)
    const id = window.setInterval(() => void refresh(true), POLL_MS)
    return () => window.clearInterval(id)
  }, [enabled, refresh])

  const markRead = useCallback(async (id: string) => {
    try {
      await rentDashboardApi.markPlatformBroadcastRead(id)
      setBroadcasts((prev) => {
        const next = prev.map((b) => (b.id === id ? { ...b, unread: false } : b))
        setUnread(next.filter((b) => b.unread && !b.dismissed).length)
        return next
      })
    } catch {
      // next poll corrects
    }
  }, [])

  const dismiss = useCallback(async (id: string) => {
    try {
      await rentDashboardApi.dismissPlatformBroadcast(id)
      setBroadcasts((prev) => {
        const next = prev.map((b) =>
          b.id === id ? { ...b, dismissed: true, unread: false } : b,
        )
        setUnread(next.filter((b) => b.unread && !b.dismissed).length)
        return next
      })
    } catch {
      // next poll corrects
    }
  }, [])

  const markAllRead = useCallback(async () => {
    const unreadIds = broadcasts.filter((b) => b.unread && !b.dismissed).map((b) => b.id)
    if (unreadIds.length === 0) return
    await Promise.all(unreadIds.map((id) => rentDashboardApi.markPlatformBroadcastRead(id).catch(() => undefined)))
    setBroadcasts((prev) => prev.map((b) => ({ ...b, unread: false })))
    setUnread(0)
  }, [broadcasts])

  const visible = broadcasts.filter((b) => !b.dismissed)

  return {
    broadcasts: visible,
    unread,
    loading,
    error,
    refresh: () => refresh(false),
    markRead,
    dismiss,
    markAllRead,
  }
}
