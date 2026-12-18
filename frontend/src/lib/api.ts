export interface CreateShortUrlPayload {
  url: string
  expiresAt?: string | null
}

export interface ShortUrlResult {
  shortCode: string
  shortUrl: string
}

export interface RecentLinkItem extends ShortUrlResult {
  originalUrl: string
  expiresAt?: string | null
  createdAt: string
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export async function createShortUrl(payload: CreateShortUrlPayload): Promise<ShortUrlResult> {
  const response = await fetch(`${API_BASE}/api/v1/urls`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url: payload.url,
      ...(payload.expiresAt ? { expiresAt: payload.expiresAt } : {}),
    }),
  })

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(errorBody?.message ?? 'Unable to shorten URL. Please check the URL and try again.')
  }

  return (await response.json()) as ShortUrlResult
}
