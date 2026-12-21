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
    <div className="relative flex h-dvh flex-col overflow-hidden bg-white text-[#252420]">
      {/* Gold Sunset Gradient from Top, Fading Smoothly at the Middle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[58%]"
        style={{
          background:
            'radial-gradient(80% 70% at 50% 34%, rgba(255, 249, 235, 0.7) 0%, rgba(255, 210, 138, 0.24) 55%, transparent 100%), linear-gradient(180deg, #E6891D 0%, #FFB340 24%, #FFC464 44%, #FFE7B8 72%, #FFF9EB 88%, #FFFFFF 100%)',
        }}
      />

      {/* Smooth Rising White Sun Curve Holding the Hero Content */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 top-[24%] flex flex-col sm:top-[22%]"
      >
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="block h-16 w-full shrink-0 sm:h-24 md:h-28"
        >
          <path d="M0,120 Q720,-60 1440,120 Z" fill="#FFFFFF" />
        </svg>
        <div className="flex-1 bg-white" />
      </div>

      {/* Liquid-Glass Rounded Navbar: Left name only, Right Sign in */}
      <div className="relative z-30 shrink-0 px-4 pt-3.5 sm:px-6 sm:pt-4">
        <header className="mx-auto flex h-13 max-w-5xl items-center justify-between rounded-full border border-white/50 bg-white/30 px-5 shadow-[0_4px_20px_rgba(155,90,14,0.08)] backdrop-blur-xl sm:h-14 sm:px-6">
          <a
            href="/"
            className="text-base font-bold tracking-tight text-[#252420] transition-opacity hover:opacity-80 sm:text-lg"
          >
            NanoURL
          </a>

          {session ? (
            <Button
              size="sm"
              className="rounded-full bg-[#252420] px-4 text-white hover:bg-[#3C3A36]"
              onClick={() => setViewMode('dashboard')}
            >
              Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              size="sm"
              className="rounded-full bg-[#252420] px-4 text-white hover:bg-[#3C3A36]"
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

      {/* Centered Hero Inside the White Sun Curve — Fits Single Viewport */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-4 pt-[16dvh] pb-6 sm:px-6 sm:pt-[15dvh] sm:pb-8">
        <PixelField />

        <div className="relative z-10 mx-auto w-full max-w-2xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="text-3xl font-extrabold tracking-tight text-[#252420] sm:text-5xl lg:text-6xl sm:leading-[1.08]">
              Your links deserve better.
            </h1>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6D6C67] sm:mt-4 sm:text-base">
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
            className="mx-auto mt-6 w-full max-w-xl space-y-2 sm:mt-7"
          >
            <div className="flex items-center gap-2 rounded-full border border-[#DBD7D2] bg-white p-1.5 pl-4 shadow-[0_8px_28px_rgba(37,36,32,0.06)] transition-all focus-within:border-[#A3A19D] focus-within:ring-4 focus-within:ring-[#FFD28A]/35">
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
                className="h-10 shrink-0 rounded-full bg-[#252420] px-5 text-sm font-semibold text-white transition-all hover:bg-[#3C3A36] active:scale-[0.97] disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? '...' : 'nano it!'}
              </button>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowExpiration((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D6C67] transition-colors hover:text-[#252420] cursor-pointer"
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
                  <div className="mx-auto flex max-w-sm items-center justify-between gap-2 rounded-xl border border-[#DBD7D2] bg-white px-3 py-1.5">
                    <label htmlFor="expires-at" className="text-xs font-medium text-[#54524E]">
                      Expires at
                    </label>
                    <input
                      id="expires-at"
                      type="datetime-local"
                      value={expiresAtLocal}
                      onChange={(e) => setExpiresAtLocal(e.target.value)}
                      className="rounded-md border border-[#DBD7D2] bg-white px-2 py-1 text-xs text-[#252420] focus:outline-none"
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
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={springSnappy}
                className="mx-auto mt-4 max-w-xl text-left"
              >
                <Card className="overflow-hidden border-[#DBD7D2] bg-white shadow-[0_6px_24px_rgba(37,36,32,0.05)]">
                  <CardContent className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-0.5">
                      <Badge className="bg-[#FFF9EB] text-[#9B5A0E] border border-[#FFE7B8]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F59E2B]" />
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
                        size="sm"
                        onClick={() => handleCopy(latestResult.shortUrl, latestResult.shortCode)}
                        className="rounded-full bg-[#252420] px-4 text-white hover:bg-[#3C3A36]"
                      >
                        {copiedCode === latestResult.shortCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#FFD28A]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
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
                        className="h-8 w-8 rounded-full border-[#DBD7D2] text-[#252420] hover:bg-[#EDEBE6]"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                      </Button>

                      <a
                        href={latestResult.shortUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Open link"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DBD7D2] bg-white text-[#54524E] transition-colors hover:bg-[#EDEBE6] hover:text-[#252420]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Compact Recent Link (single row so viewport stays scroll-free) */}
          {recentLinks.length > 0 && !latestResult && !showExpiration && (
            <div className="mx-auto mt-4 max-w-xl text-left">
              {recentLinks.slice(0, 1).map((item) => (
                <div
                  key={item.shortCode}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#DBD7D2] bg-[#F3F1EC]/55 px-3.5 py-2"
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
                      <Check className="h-3.5 w-3.5 text-[#C97415]" />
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
            className="mt-7 flex flex-col items-center gap-4 sm:mt-8"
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
                <BarChart3 className="h-3.5 w-3.5 text-[#C97415]" />
                Click Insights
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#E6891D]" />
                Link Security
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#54524E]" />
                Auto Expiry
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Route className="h-3.5 w-3.5 text-[#9B5A0E]" />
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
