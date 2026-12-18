import { api } from './api'
import { getAdminToken } from './auth'
import type { Entry, NewEntry } from './finance'

const headers = (): Record<string, string> => ({ Authorization: `Bearer ${getAdminToken() ?? ''}` })

export const listEntries = (month: string) => api<Entry[]>(`/api/finances?month=${month}`, { headers: headers() })

export async function createEntry(entry: NewEntry): Promise<void> {
  await api('/api/finances', { method: 'POST', headers: headers(), body: JSON.stringify(entry) })
}

export async function deleteEntry(id: string): Promise<void> {
  await api(`/api/finances/${encodeURIComponent(id)}`, { method: 'DELETE', headers: headers() })
}
