import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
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
  X,
} from 'lucide-react'
import { AuthModal } from '@/components/AuthModal'
import { DashboardView } from '@/components/DashboardView'
import { LinkErrorView } from '@/components/LinkErrorView'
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

const CAPABILITIES = [
  { label: 'Click Insights', icon: BarChart3 },
  { label: 'Link Security', icon: ShieldCheck },
  { label: 'Auto Expiry', icon: Clock },
  { label: 'Smart Routing', icon: Route },
] as const

const WAVE_BANDS = [
  'M0 16 Q180 12 360 15 T720 14 T1080 15 T1440 13 L1440 19 L0 19 Z',
  'M0 32 Q240 27 480 31 T960 30 T1440 33 L1440 38 L0 38 Z',
  'M0 54 Q210 47 420 53 T840 52 T1260 54 T1440 51 L1440 60 L0 60 Z',
  'M0 80 Q280 72 560 79 T1120 77 T1440 82 L1440 90 L0 90 Z',
  'M0 112 Q220 103 460 110 T980 109 T1440 114 L1440 126 L0 126 Z',
  'M0 146 Q260 138 540 145 T1060 143 T1440 147 L1440 164 L0 164 Z',
] as const

const WATER_GLINTS = [
  { x: 642, y: 6, w: 156, h: 1.8, o: 0.92 },
  { x: 608, y: 12, w: 224, h: 2.1, o: 0.82 },
  { x: 632, y: 19, w: 176, h: 1.8, o: 0.78 },
  { x: 584, y: 27, w: 272, h: 2.4, o: 0.68 },
  { x: 616, y: 36, w: 208, h: 2.2, o: 0.62 },
  { x: 560, y: 46, w: 320, h: 2.8, o: 0.54 },
  { x: 598, y: 57, w: 244, h: 2.6, o: 0.48 },
  { x: 538, y: 69, w: 364, h: 3.1, o: 0.42 },
  { x: 572, y: 83, w: 296, h: 3.0, o: 0.36 },
  { x: 510, y: 98, w: 420, h: 3.6, o: 0.30 },
  { x: 545, y: 114, w: 350, h: 3.4, o: 0.26 },
  { x: 478, y: 132, w: 484, h: 4.0, o: 0.22 },
  { x: 446, y: 152, w: 548, h: 4.4, o: 0.17 },
  { x: 96, y: 24, w: 140, h: 1.4, o: 0.18 },
  { x: 1188, y: 26, w: 152, h: 1.4, o: 0.18 },
  { x: 24, y: 64, w: 186, h: 1.8, o: 0.14 },
  { x: 1218, y: 68, w: 176, h: 1.8, o: 0.14 },
  { x: 124, y: 118, w: 204, h: 2.2, o: 0.12 },
  { x: 1106, y: 122, w: 220, h: 2.2, o: 0.12 },
] as const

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
      <MotionConfig reducedMotion="user">
        <LinkErrorView
          reason={reason}
          onBackHome={() => {
            window.history.replaceState({}, '', '/')
            setViewMode('quick')
          }}
        />
      </MotionConfig>
    )
  }

  if (session && viewMode === 'dashboard') {
    return (
      <MotionConfig reducedMotion="user">
        <DashboardView
          session={session}
          onSignOut={handleSignOut}
          onOpenQuickShortener={() => setViewMode('quick')}
        />
      </MotionConfig>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="sunset-sky relative flex h-dvh flex-col overflow-hidden text-[#252420]">
        {/* Atmospheric Outer Halo Behind the Sun */}
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1, 1.03, 1], opacity: [0.84, 0.96, 0.84] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          className="sunset-sun-halo pointer-events-none absolute left-1/2 bottom-[9dvh] h-[min(108vw,58dvh,440px)] w-[min(108vw,58dvh,440px)] -translate-x-1/2 rounded-full blur-2xl sm:bottom-[3dvh] sm:h-[min(90dvh,760px)] sm:w-[min(90dvh,760px)]"
        />

        {/* Luminous White-Gold Sun Orb Holding the Hero */}
        <div
          aria-hidden="true"
          className="sunset-sun-core pointer-events-none absolute left-1/2 bottom-[14dvh] h-[min(92vw,52dvh,390px)] w-[min(92vw,52dvh,390px)] -translate-x-1/2 rounded-full sm:bottom-[8.5dvh] sm:h-[min(73dvh,640px)] sm:w-[min(73dvh,640px)]"
        />

        {/* Calm Sunlit Ocean Horizon Strip */}
        <div
          aria-hidden="true"
          className="sunset-ocean pointer-events-none absolute inset-x-0 bottom-0 h-[17dvh] min-h-[104px] max-h-[196px]"
        >
          <div className="sunset-horizon-flare absolute inset-x-0 -top-2 h-4" />
          <div className="h-px w-full bg-gradient-to-r from-[#A58360]/40 via-[#FFF9EB]/90 to-[#A58360]/40" />
          <svg
            viewBox="0 0 1440 180"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id="sun-shimmer" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFF9EB" stopOpacity="0" />
                <stop offset="32%" stopColor="#FFE7B8" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.98" />
                <stop offset="68%" stopColor="#FFE7B8" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#FFF9EB" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="wave-trough" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#5C4736" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#5C4736" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="sun-path" x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#FFFDF7" stopOpacity="0.7" />
                <stop offset="45%" stopColor="#FFD28A" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#FFB340" stopOpacity="0.06" />
              </linearGradient>
            </defs>

            {/* Tapered sun reflection column */}
            <polygon points="628,0 812,0 990,180 450,180" fill="url(#sun-path)" />

            {/* Subtle layered wave troughs */}
            {WAVE_BANDS.map((d, i) => (
              <path key={i} d={d} fill="url(#wave-trough)" />
            ))}

            {/* Shimmering horizontal highlights */}
            <g className="ocean-shimmer">
              {WATER_GLINTS.map((g, i) => (
                <rect
                  key={i}
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  rx={g.h / 2}
                  fill="url(#sun-shimmer)"
                  opacity={g.o}
                />
              ))}
            </g>
          </svg>
        </div>

        {/* Liquid-Glass Capsule Navbar: Left name only, Right Sign In */}
        <div className="relative z-30 shrink-0 px-4 pt-4 sm:px-6 sm:pt-5">
          <header className="liquid-glass mx-auto flex h-13 max-w-5xl items-center justify-between rounded-full px-5 sm:h-14 sm:px-6">
            <a
              href="/"
              className="text-[15px] font-semibold tracking-[-0.02em] text-[#252420] transition-opacity hover:opacity-75 sm:text-base"
            >
              NanoURL
            </a>

            {session ? (
              <Button
                size="sm"
                className="h-9 rounded-full bg-[#252420] px-4 text-xs font-semibold text-[#F3F1EC] hover:bg-[#3C3A36]"
                onClick={() => setViewMode('dashboard')}
              >
                Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                size="sm"
                className="h-9 rounded-full bg-[#252420] px-4.5 text-xs font-semibold text-[#F3F1EC] hover:bg-[#3C3A36]"
                onClick={() => openAuth('login')}
              >
                Sign In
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

        {/* Hero Content Centered Inside the Sun Orb — Strict Single Viewport */}
        <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-5 pt-6 pb-[13dvh] sm:px-6 sm:pt-0 sm:pb-[11dvh]">
          <div className="mx-auto w-full max-w-[540px] text-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <h1 className="text-[2.15rem] font-bold leading-[1.06] tracking-[-0.03em] text-[#252420] sm:text-5xl lg:text-[3.3rem]">
                Your{' '}
                <span className="font-bold italic tracking-[-0.02em] text-[#9B5A0E]">links</span>
                <br />
                deserve better.
              </h1>

              <p className="mx-auto mt-3.5 max-w-[440px] text-[13px] leading-[1.58] text-[#54524E] sm:mt-4 sm:text-[14.5px]">
                Shorten, manage, and track your links effortlessly. Create branded URLs, uncover
                click insights, and keep every campaign organized—all in one powerful workspace.
              </p>
            </motion.div>

            {/* Pure White Pill URL Field with Charcoal "nano it!" Button Inside */}
            <motion.form
              onSubmit={handleShorten}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto mt-5 w-full max-w-[490px] space-y-2.5 sm:mt-6"
            >
              <div className="flex items-center gap-2 rounded-full border border-[#DBD7D2]/90 bg-white p-1.5 pl-4 shadow-[0_10px_30px_rgba(155,90,14,0.10),0_1px_2px_rgba(37,36,32,0.04)] transition-all focus-within:border-[#C9A67D] focus-within:ring-4 focus-within:ring-[#FFD28A]/45">
                <Link2 className="h-4 w-4 shrink-0 text-[#6D6C67]" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste your long link here..."
                  aria-label="Destination URL"
                  autoComplete="url"
                  spellCheck={false}
                  className="h-9 min-w-0 flex-1 bg-transparent font-mono text-xs text-[#252420] placeholder:text-[#888681] focus:outline-none sm:h-10 sm:text-[13.5px]"
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 shrink-0 rounded-full bg-[#252420] px-5 text-xs font-semibold text-[#F3F1EC] transition-all hover:bg-[#3C3A36] active:scale-[0.97] disabled:opacity-60 cursor-pointer sm:h-10 sm:px-6 sm:text-[13.5px]"
                >
                  {isSubmitting ? '...' : 'nano it!'}
                </button>
              </div>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setShowExpiration((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#54524E] transition-colors hover:text-[#252420] cursor-pointer"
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
                    <div className="mx-auto flex max-w-xs items-center justify-between gap-2 rounded-full border border-[#DBD7D2] bg-white px-4 py-1.5 shadow-xs">
                      <label htmlFor="expires-at" className="text-xs font-medium text-[#54524E]">
                        Expires
                      </label>
                      <input
                        id="expires-at"
                        type="datetime-local"
                        value={expiresAtLocal}
                        onChange={(e) => setExpiresAtLocal(e.target.value)}
                        className="bg-transparent text-xs text-[#252420] focus:outline-none"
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
                  className="mx-auto mt-3 max-w-[490px] text-left"
                >
                  <Card className="overflow-hidden border-[#DBD7D2] bg-white/95 shadow-[0_8px_28px_rgba(155,90,14,0.10)] backdrop-blur-sm">
                    <CardContent className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge className="border border-[#FFE7B8] bg-[#FFF9EB] text-[#9B5A0E]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E2B]" />
                            Ready
                          </Badge>
                          <p className="truncate font-mono text-[13px] font-semibold text-[#252420]">
                            {latestResult.shortUrl}
                          </p>
                        </div>
                        <p className="truncate text-[11px] text-[#6D6C67]">{latestResult.originalUrl}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleCopy(latestResult.shortUrl, latestResult.shortCode)}
                          className="rounded-full bg-[#252420] px-3.5 text-[#F3F1EC] hover:bg-[#3C3A36]"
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

                        <button
                          type="button"
                          onClick={() => setLatestResult(null)}
                          aria-label="Dismiss result"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#888681] transition-colors hover:bg-[#EDEBE6] hover:text-[#252420] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Open Dashboard CTA + Single-Line Brand Capabilities */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 flex flex-col items-center gap-3.5 sm:mt-7 sm:gap-4.5"
            >
              <Button
                size="lg"
                onClick={() => openAuth('register')}
                className="h-10 rounded-full border border-[#DBD7D2]/90 bg-white/95 px-6 text-[13.5px] font-semibold text-[#252420] shadow-[0_6px_18px_rgba(155,90,14,0.08)] hover:bg-[#FFF9EB]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[11.5px] font-medium text-[#54524E] sm:flex-nowrap sm:text-xs">
                {CAPABILITIES.map(({ label, icon: Icon }) => (
                  <span key={label} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                    <Icon className="h-3.5 w-3.5 text-[#C97415]" />
                    {label}
                  </span>
                ))}
              </div>
            </motion.div>
          </div>
        </main>
      </div>
    </MotionConfig>
  )
}

export default App
