import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  QrCode,
  Route,
  ShieldCheck,
} from 'lucide-react'
import { AuthModal } from '@/components/AuthModal'
import { DashboardView } from '@/components/DashboardView'
import { LinkErrorView } from '@/components/LinkErrorView'
import { PixelField } from '@/components/PixelField'
import { QrCodeModal } from '@/components/QrCodeModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { createShortUrl, type AuthSession, type RecentLinkItem } from '@/lib/api'

const RECENT_LINKS_STORAGE_KEY = 'nanourl.recent_links.v1'
const AUTH_STORAGE_KEY = 'nanourl.auth.v1'

const springSnappy = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
}

function loadRecentLinks(): RecentLinkItem[] {
  try {
    const raw = localStorage.getItem(RECENT_LINKS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as RecentLinkItem[]).slice(0, 4) : []
  } catch {
    return []
  }
}

function loadAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as AuthSession) : null
  } catch {
    return null
  }
}

export function App() {
  const [session, setSession] = useState<AuthSession | null>(loadAuthSession)
  const [viewMode, setViewMode] = useState<'quick' | 'dashboard'>(() =>
    loadAuthSession() ? 'dashboard' : 'quick',
  )
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login')

  const [urlInput, setUrlInput] = useState('')
  const [showExpiration, setShowExpiration] = useState(false)
  const [expiresAtLocal, setExpiresAtLocal] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [latestResult, setLatestResult] = useState<RecentLinkItem | null>(null)
  const [recentLinks, setRecentLinks] = useState<RecentLinkItem[]>(loadRecentLinks)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [qrOpen, setQrOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_LINKS_STORAGE_KEY, JSON.stringify(recentLinks.slice(0, 4)))
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  }, [recentLinks])

  async function handleShorten(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    const trimmed = urlInput.trim()
    if (!trimmed) {
      setErrorMessage('Paste a destination URL starting with http:// or https://')
      return
    }

    let isoExpiration: string | null = null
    if (showExpiration && expiresAtLocal) {
      const parsedDate = new Date(expiresAtLocal)
      if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
        setErrorMessage('Expiration must be a valid future date and time.')
        return
      }
      isoExpiration = parsedDate.toISOString()
    }

    setIsSubmitting(true)
    try {
      const result = await createShortUrl({
        url: trimmed,
        expiresAt: isoExpiration,
      })
      const item: RecentLinkItem = {
        ...result,
        originalUrl: trimmed,
        expiresAt: isoExpiration,
        createdAt: new Date().toISOString(),
      }
      setLatestResult(item)
      setRecentLinks((prev) => [item, ...prev.filter((x) => x.shortCode !== item.shortCode)].slice(0, 4))
      setUrlInput('')
      setExpiresAtLocal('')
      setShowExpiration(false)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCopy(shortUrl: string, shortCode: string) {
    try {
      await navigator.clipboard.writeText(shortUrl)
      setCopiedCode(shortCode)
      window.setTimeout(() => {
        setCopiedCode((current) => (current === shortCode ? null : current))
      }, 1800)
    } catch {
      // Ignore clipboard errors.
    }
  }

  function openAuth(mode: 'login' | 'register') {
    if (session) {
      setViewMode('dashboard')
      return
    }
    setAuthModalMode(mode)
    setAuthModalOpen(true)
  }

  function handleAuthenticated(nextSession: AuthSession) {
    setSession(nextSession)
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession))
    } catch {
      // Ignore storage errors.
    }
    setViewMode('dashboard')
  }

  function handleSignOut() {
    setSession(null)
    setViewMode('quick')
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // Ignore storage errors.
    }
  }

  if (typeof window !== 'undefined' && window.location.pathname === '/unavailable') {
    const reasonParam = new URLSearchParams(window.location.search).get('reason')
    const reason =
      reasonParam === 'expired' || reasonParam === 'inactive' ? reasonParam : 'not-found'
    return (
      <LinkErrorView
        reason={reason}
        onBackHome={() => {
          window.history.replaceState({}, '', '/')
          setViewMode('quick')
        }}
      />
    )
  }

  if (session && viewMode === 'dashboard') {
    return (
      <DashboardView
        session={session}
        onSignOut={handleSignOut}
        onOpenQuickShortener={() => setViewMode('quick')}
      />
    )
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#F3F1EC] text-[#252420] flex flex-col">
      {/* Sweeping Atmospheric Gradient (Baby Blue -> Paper Light Canvas) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] sm:h-[620px]"
        style={{
          background:
            'radial-gradient(115% 85% at 50% 0%, #172554 0%, #1E40AF 24%, #2563EB 44%, #60A5FA 64%, #DBEAFE 80%, #F3F1EC 100%)',
        }}
      />

      {/* Luminous Curved Horizon Arc above the Hero Tagline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[118px] h-[520px] w-[1100px] -translate-x-1/2 rounded-full sm:top-[130px] sm:h-[680px] sm:w-[1400px]"
        style={{
          borderTop: '1.5px solid rgba(255, 255, 255, 0.72)',
          boxShadow:
            '0 -10px 45px rgba(147, 197, 253, 0.75), 0 -2px 14px rgba(255, 255, 255, 0.9), inset 0 18px 40px -18px rgba(255, 255, 255, 0.45)',
          background:
            'radial-gradient(50% 25% at 50% 0%, rgba(255, 255, 255, 0.22) 0%, rgba(147, 197, 253, 0.08) 55%, transparent 100%)',
        }}
      />

      {/* Liquid-Glass Rounded Navbar: Left name only, Right Sign in */}
      <div className="sticky top-0 z-30 px-4 pt-4 sm:px-6 sm:pt-5">
        <header className="mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full border border-white/25 bg-white/15 px-5 shadow-[0_4px_24px_rgba(23,37,84,0.12)] backdrop-blur-xl sm:h-15 sm:px-6">
          <a
            href="/"
            className="text-base font-bold tracking-tight text-white transition-opacity hover:opacity-85 sm:text-lg"
          >
            NanoURL
          </a>

          {session ? (
            <Button
              size="sm"
              className="rounded-full bg-white px-4 text-[#172554] hover:bg-[#EEF6FF]"
              onClick={() => setViewMode('dashboard')}
            >
              Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              size="sm"
              className="rounded-full bg-white px-4 text-[#172554] hover:bg-[#EEF6FF]"
              onClick={() => openAuth('login')}
            >
              Sign in
            </Button>
          )}
        </header>
      </div>

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <QrCodeModal
        open={qrOpen && latestResult !== null}
        shortCode={latestResult?.shortCode ?? ''}
        shortUrl={latestResult?.shortUrl ?? ''}
        onClose={() => setQrOpen(false)}
      />

      {/* Centered Hero with Animated Pixel Squares on Left & Right */}
      <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 pt-16 pb-16 sm:px-6 sm:pt-20 sm:pb-20">
        <PixelField />

        <div className="relative z-10 mx-auto w-full max-w-2xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_18px_rgba(23,37,84,0.35)] sm:text-6xl sm:leading-[1.08]">
              Your links deserve better.
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[#EEF6FF]/95 sm:text-base">
              Shorten, manage, and track your links effortlessly. Create branded URLs, uncover click
              insights, and keep every campaign organized—all in one powerful workspace.
            </p>
          </motion.div>

          {/* White Rounded URL Field with Black "nano it!" Button Inside */}
          <motion.form
            onSubmit={handleShorten}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-9 w-full max-w-xl space-y-2.5"
          >
            <div className="flex items-center gap-2 rounded-full border border-[#DBD7D2] bg-white p-1.5 pl-4 shadow-[0_8px_30px_rgba(23,37,84,0.08)] transition-all focus-within:border-[#A3A19D] focus-within:ring-4 focus-within:ring-[#93C5FD]/25">
              <Link2 className="h-4 w-4 shrink-0 text-[#888681]" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste your long link here..."
                aria-label="Destination URL"
                className="h-10 min-w-0 flex-1 bg-transparent font-mono text-xs text-[#252420] placeholder:text-[#888681] focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 shrink-0 rounded-full bg-[#252420] px-5 text-sm font-semibold text-[#F3F1EC] transition-all hover:bg-[#3C3A36] active:scale-[0.97] disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? '...' : 'nano it!'}
              </button>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowExpiration((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172554]/80 transition-colors hover:text-[#172554] cursor-pointer"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                {showExpiration ? 'Hide expiration' : 'Set optional expiry'}
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showExpiration && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={springSnappy}
                  className="overflow-hidden"
                >
                  <div className="mx-auto flex max-w-sm items-center justify-between gap-2 rounded-xl border border-[#DBD7D2] bg-white/80 px-3 py-2">
                    <label htmlFor="expires-at" className="text-xs font-medium text-[#54524E]">
                      Expires at
                    </label>
                    <input
                      id="expires-at"
                      type="datetime-local"
                      value={expiresAtLocal}
                      onChange={(e) => setExpiresAtLocal(e.target.value)}
                      className="rounded-md border border-[#DBD7D2] bg-[#F3F1EC] px-2 py-1 text-xs text-[#252420] focus:outline-none"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {errorMessage && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="text-xs font-medium text-[#9B5A0E]"
                >
                  {errorMessage}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.form>

          {/* Instant Result Card */}
          <AnimatePresence mode="popLayout">
            {latestResult && (
              <motion.div
                key={latestResult.shortCode}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={springSnappy}
                className="mx-auto mt-6 max-w-xl text-left"
              >
                <Card className="overflow-hidden border-[#DBD7D2] bg-white/90 backdrop-blur-sm">
                  <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <Badge className="bg-[#EEF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]" />
                        Ready
                      </Badge>
                      <p className="truncate font-mono text-sm font-semibold text-[#252420]">
                        {latestResult.shortUrl}
                      </p>
                      <p className="truncate text-xs text-[#6D6C67]">{latestResult.originalUrl}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        onClick={() => handleCopy(latestResult.shortUrl, latestResult.shortCode)}
                        className="rounded-full bg-[#252420] text-[#F3F1EC] hover:bg-[#3C3A36]"
                      >
                        {copiedCode === latestResult.shortCode ? (
                          <>
                            <Check className="h-4 w-4 text-[#FFD28A]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            Copy
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setQrOpen(true)}
                        aria-label="Show QR code"
                        className="rounded-full border-[#DBD7D2] text-[#252420] hover:bg-[#EDEBE6]"
                      >
                        <QrCode className="h-4 w-4" />
                      </Button>

                      <a
                        href={latestResult.shortUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Open link"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DBD7D2] bg-white text-[#54524E] transition-colors hover:bg-[#EDEBE6] hover:text-[#252420]"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Compact Recent Links */}
          {recentLinks.length > 0 && !latestResult && (
            <div className="mx-auto mt-6 max-w-xl space-y-1.5 text-left">
              {recentLinks.slice(0, 2).map((item) => (
                <div
                  key={item.shortCode}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#DBD7D2] bg-white/70 px-3.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-[#252420]">
                      {item.shortUrl}
                    </p>
                    <p className="truncate text-[11px] text-[#888681]">{item.originalUrl}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-[#54524E] hover:bg-[#EDEBE6]"
                    onClick={() => handleCopy(item.shortUrl, item.shortCode)}
                  >
                    {copiedCode === item.shortCode ? (
                      <Check className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Dashboard CTA + Clean Single-Line Capabilities */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="mt-10 flex flex-col items-center gap-5"
          >
            <Button
              size="lg"
              onClick={() => openAuth('register')}
              className="rounded-full border border-[#DBD7D2] bg-white px-6 text-[#252420] shadow-xs hover:bg-[#EDEBE6]"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Button>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-[#6D6C67]">
              <span className="inline-flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-[#3B82F6]" />
                Click Insights
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#C97415]" />
                Link Security
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#54524E]" />
                Auto Expiry
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Route className="h-3.5 w-3.5 text-[#2563EB]" />
                Smart Routing
              </span>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  )
}

export default App
