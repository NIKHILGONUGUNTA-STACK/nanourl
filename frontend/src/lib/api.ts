export interface CreateShortUrlPayload {
  url: string
  expiresAt?: string | null
  title?: string
  folder?: string
  campaignId?: number | null
  workspaceId?: number | null
}

export interface UpdateShortUrlPayload {
  url?: string
  active?: boolean
  expiresAt?: string | null
  clearExpiration?: boolean
  title?: string
  folder?: string
  campaignId?: number | null
}

export interface ShortUrlResult {
  shortCode: string
  shortUrl: string
}

export interface UrlDetails {
  shortCode: string
  shortUrl: string
  originalUrl: string
  active: boolean
  clickCount: number
  expiresAt: string | null
  createdAt: string
  updatedAt: string
  lastAccessedAt: string | null
  title: string | null
  folder: string | null
  campaignId: number | null
  workspaceId: number | null
}

export interface RecentLinkItem extends ShortUrlResult {
  originalUrl: string
  expiresAt?: string | null
  createdAt: string
}

export interface AuthSession {
  accessToken: string
  tokenType: string
  userId: number
  email: string
  defaultWorkspaceId: number | null
  defaultWorkspaceName: string | null
}

export interface WorkspaceItem {
  id: number
  name: string
  slug: string
  createdAt: string
}

export interface CampaignItem {
  id: number
  workspaceId: number
  name: string
  source: string | null
  medium: string | null
  createdAt: string
}

export interface DailyClickCount {
  date: string
  clicks: number
}

export interface BreakdownEntry {
  label: string
  clicks: number
}

export interface TopLinkSummary {
  shortCode: string
  title: string | null
  originalUrl: string
  clicks: number
}

export interface LinkAnalytics {
  shortCode: string
  originalUrl: string
  totalClicks: number
  days: number
  clicksOverTime: DailyClickCount[]
  topReferrers: BreakdownEntry[]
  deviceBreakdown: BreakdownEntry[]
  browserBreakdown: BreakdownEntry[]
  countryBreakdown: BreakdownEntry[]
}

export interface WorkspaceAnalytics {
  workspaceId: number
  days: number
  totalClicks: number
  totalLinks: number
  activeLinks: number
  clicksOverTime: DailyClickCount[]
  topLinks: TopLinkSummary[]
  topReferrers: BreakdownEntry[]
  deviceBreakdown: BreakdownEntry[]
  countryBreakdown: BreakdownEntry[]
}

export interface ApiKeyItem {
  id: number
  workspaceId: number
  name: string
  keyPrefix: string
  active: boolean
  expiresAt: string | null
  lastUsedAt: string | null
  createdAt: string
}

export interface ApiKeyCreated {
  id: number
  workspaceId: number
  name: string
  keyPrefix: string
  rawKey: string
  expiresAt: string | null
  createdAt: string
}

export type RoutingRuleType = 'DEVICE' | 'COUNTRY' | 'LANGUAGE'

export interface RoutingRuleItem {
  id: number
  shortCode: string
  ruleType: RoutingRuleType
  matchValue: string
  targetUrl: string
  priority: number
  active: boolean
  createdAt: string
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

function normalizeShortUrl(shortCode: string, shortUrl: string): string {
  if (API_BASE && !/^http:\/\/localhost(:\d+)?$/i.test(API_BASE) && /^https?:\/\/localhost(:\d+)?\//i.test(shortUrl)) {
    return `${API_BASE}/${shortCode}`
  }
  return shortUrl
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(errorBody?.message ?? `Request failed (${response.status})`)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export async function createShortUrl(
  payload: CreateShortUrlPayload,
  token?: string | null,
): Promise<ShortUrlResult> {
  const result = await requestJson<ShortUrlResult>(
    '/api/v1/urls',
    {
      method: 'POST',
      body: JSON.stringify({
        url: payload.url,
        ...(payload.expiresAt ? { expiresAt: payload.expiresAt } : {}),
        ...(payload.title ? { title: payload.title } : {}),
        ...(payload.folder ? { folder: payload.folder } : {}),
        ...(payload.campaignId ? { campaignId: payload.campaignId } : {}),
        ...(payload.workspaceId ? { workspaceId: payload.workspaceId } : {}),
      }),
    },
    token,
  )
  return {
    ...result,
    shortUrl: normalizeShortUrl(result.shortCode, result.shortUrl),
  }
}

export function registerUser(payload: {
  email: string
  password: string
  workspaceName?: string
}): Promise<AuthSession> {
  return requestJson<AuthSession>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function loginUser(payload: { email: string; password: string }): Promise<AuthSession> {
  return requestJson<AuthSession>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function listWorkspaces(token: string): Promise<WorkspaceItem[]> {
  return requestJson<WorkspaceItem[]>('/api/v1/workspaces', {}, token)
}

export function createWorkspace(token: string, name: string): Promise<WorkspaceItem> {
  return requestJson<WorkspaceItem>(
    '/api/v1/workspaces',
    {
      method: 'POST',
      body: JSON.stringify({ name }),
    },
    token,
  )
}

export function listCampaigns(token: string, workspaceId?: number | null): Promise<CampaignItem[]> {
  const params = workspaceId ? `?workspaceId=${workspaceId}` : ''
  return requestJson<CampaignItem[]>(`/api/v1/campaigns${params}`, {}, token)
}

export function createCampaign(
  token: string,
  payload: { name: string; source?: string; medium?: string; workspaceId?: number | null },
): Promise<CampaignItem> {
  return requestJson<CampaignItem>(
    '/api/v1/campaigns',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export async function listShortUrls(
  token: string,
  filters: {
    workspaceId?: number | null
    folder?: string | null
    campaignId?: number | null
    active?: boolean | null
  } = {},
): Promise<UrlDetails[]> {
  const search = new URLSearchParams()
  if (filters.workspaceId) search.set('workspaceId', String(filters.workspaceId))
  if (filters.folder) search.set('folder', filters.folder)
  if (filters.campaignId) search.set('campaignId', String(filters.campaignId))
  if (filters.active !== undefined && filters.active !== null) {
    search.set('active', String(filters.active))
  }
  const qs = search.toString()
  const items = await requestJson<UrlDetails[]>(`/api/v1/urls${qs ? `?${qs}` : ''}`, {}, token)
  return items.map((item) => ({
    ...item,
    shortUrl: normalizeShortUrl(item.shortCode, item.shortUrl),
  }))
}

export async function updateShortUrl(
  token: string,
  shortCode: string,
  payload: UpdateShortUrlPayload,
): Promise<UrlDetails> {
  const item = await requestJson<UrlDetails>(
    `/api/v1/urls/${encodeURIComponent(shortCode)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token,
  )
  return {
    ...item,
    shortUrl: normalizeShortUrl(item.shortCode, item.shortUrl),
  }
}

export function deactivateShortUrl(token: string, shortCode: string): Promise<void> {
  return requestJson<void>(
    `/api/v1/urls/${encodeURIComponent(shortCode)}`,
    {
      method: 'DELETE',
    },
    token,
  )
}

export function getWorkspaceAnalytics(
  token: string,
  workspaceId?: number | null,
  days = 7,
): Promise<WorkspaceAnalytics> {
  const search = new URLSearchParams({ days: String(days) })
  if (workspaceId) search.set('workspaceId', String(workspaceId))
  return requestJson<WorkspaceAnalytics>(`/api/v1/analytics/overview?${search.toString()}`, {}, token)
}

export function getLinkAnalytics(
  token: string,
  shortCode: string,
  days = 7,
): Promise<LinkAnalytics> {
  return requestJson<LinkAnalytics>(
    `/api/v1/urls/${encodeURIComponent(shortCode)}/analytics?days=${days}`,
    {},
    token,
  )
}

export function listApiKeys(token: string, workspaceId?: number | null): Promise<ApiKeyItem[]> {
  const params = workspaceId ? `?workspaceId=${workspaceId}` : ''
  return requestJson<ApiKeyItem[]>(`/api/v1/api-keys${params}`, {}, token)
}

export function createApiKey(
  token: string,
  payload: { name: string; workspaceId?: number | null; expiresAt?: string | null },
): Promise<ApiKeyCreated> {
  return requestJson<ApiKeyCreated>(
    '/api/v1/api-keys',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function revokeApiKey(token: string, id: number): Promise<void> {
  return requestJson<void>(
    `/api/v1/api-keys/${id}`,
    {
      method: 'DELETE',
    },
    token,
  )
}

export function listRoutingRules(token: string, shortCode: string): Promise<RoutingRuleItem[]> {
  return requestJson<RoutingRuleItem[]>(
    `/api/v1/urls/${encodeURIComponent(shortCode)}/routes`,
    {},
    token,
  )
}

export function createRoutingRule(
  token: string,
  shortCode: string,
  payload: {
    ruleType: RoutingRuleType
    matchValue: string
    targetUrl: string
    priority?: number
  },
): Promise<RoutingRuleItem> {
  return requestJson<RoutingRuleItem>(
    `/api/v1/urls/${encodeURIComponent(shortCode)}/routes`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function deleteRoutingRule(token: string, shortCode: string, ruleId: number): Promise<void> {
  return requestJson<void>(
    `/api/v1/urls/${encodeURIComponent(shortCode)}/routes/${ruleId}`,
    {
      method: 'DELETE',
    },
    token,
  )
}
