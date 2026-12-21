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
      <div className="relative flex h-dvh flex-col overflow-hidden bg-[#F3F1EC] text-[#252420]">
        {/* Liquid-Glass Capsule Navbar: Left name only, Right concentric Sign In */}
        <div className="relative z-30 shrink-0 bg-[#F3F1EC] px-4 py-3.5 sm:px-6 sm:py-4">
          <header className="liquid-glass mx-auto flex max-w-5xl items-center justify-between rounded-full py-1.5 pl-5 pr-1.5 sm:pl-6">
            <a
              href="/"
              className="inline-flex items-center gap-2 text-[15px] font-bold tracking-[-0.025em] text-black transition-opacity hover:opacity-75 sm:text-base"
            >
              <img
                src="/nanourl-logo.png"
                alt=""
                width={22}
                height={22}
                className="h-5 w-5 shrink-0 object-contain sm:h-[22px] sm:w-[22px]"
              />
              <span>nanourl</span>
            </a>

            {session ? (
              <Button
                size="sm"
                className="h-9 rounded-full bg-[#252420] px-5 text-xs font-semibold text-[#F3F1EC] hover:bg-[#3C3A36] sm:h-10 sm:px-5 sm:text-[13px]"
                onClick={() => setViewMode('dashboard')}
              >
                Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                size="sm"
                className="h-9 rounded-full bg-[#252420] px-5 text-xs font-semibold text-[#F3F1EC] hover:bg-[#3C3A36] sm:h-10 sm:px-5 sm:text-[13px]"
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

        {/* Hero — Gradient starts right after nav and ends right after URL field */}
        <main className="relative z-10 flex min-h-0 flex-1 flex-col">
          <section className="orange-hero-gradient relative shrink-0 overflow-hidden px-5 pt-10 pb-9 sm:px-6 sm:pt-14 sm:pb-11">
            {/* Soft top fade from Paper canvas right below the navbar */}
            <div
              aria-hidden="true"
              className="orange-hero-fade-top pointer-events-none absolute inset-x-0 top-0 h-8 sm:h-10"
            />
            {/* Soft bottom fade into Paper canvas right beneath the URL field */}
            <div
              aria-hidden="true"
              className="orange-hero-fade pointer-events-none absolute inset-x-0 bottom-0 h-8 sm:h-10"
            />

            <div className="relative z-10 mx-auto w-full max-w-[540px] text-center">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                <h1 className="text-[2.15rem] font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl lg:text-[3.35rem]">
                  Your{' '}
                  <span className="font-bold italic tracking-[-0.02em] text-[#FFE8D8]">links</span>
                  <br />
                  deserve better.
                </h1>

                <p className="mx-auto mt-3.5 max-w-[440px] text-[13px] leading-[1.58] text-white/92 sm:mt-4 sm:text-[14.5px]">
                  Shorten, manage, and track your links effortlessly. Create branded URLs, uncover
                  click insights, and keep every campaign organized—all in one powerful workspace.
                </p>
              </motion.div>

              {/* Pure White Pill URL Field with Charcoal "nano it!" Button Inside */}
              <motion.form
                id="shorten-form"
                onSubmit={handleShorten}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto mt-6 w-full max-w-[490px] sm:mt-7"
              >
                <div className="flex items-center gap-2 rounded-full border border-white/80 bg-white p-1.5 pl-4 shadow-[0_14px_36px_rgba(118,16,0,0.22),0_2px_6px_rgba(37,36,32,0.06)] transition-all focus-within:ring-4 focus-within:ring-white/45">
                  <Link2 className="h-4 w-4 shrink-0 text-[#6D6C67]" />
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Paste your long link here..."
                    aria-label="Destination URL"
                    autoComplete="url"
                    spellCheck={false}
                    className="h-9 min-w-0 flex-1 bg-transparent font-mono text-xs text-[#252420] placeholder:font-sans placeholder:text-[#888681] focus:outline-none sm:h-10 sm:text-[13.5px]"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-9 shrink-0 rounded-full bg-[#252420] px-5 text-xs font-semibold text-[#F3F1EC] transition-all hover:bg-[#3C3A36] active:scale-[0.97] disabled:opacity-60 cursor-pointer sm:h-10 sm:px-6 sm:text-[13.5px]"
                  >
                    {isSubmitting ? '...' : 'nano it!'}
                  </button>
                </div>
              </motion.form>
            </div>
          </section>

          {/* Lower Paper Canvas: Expiry, Result, Open Dashboard & Capabilities */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-start bg-[#F3F1EC] px-5 pt-4 pb-6 sm:px-6 sm:pt-5 sm:pb-8">
            <div className="mx-auto w-full max-w-[540px] text-center">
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
                    <div className="mx-auto mt-2.5 flex max-w-xs items-center justify-between gap-2 rounded-full border border-[#DBD7D2] bg-white px-4 py-1.5 shadow-xs">
                      <label htmlFor="expires-at" className="text-xs font-medium text-[#54524E]">
                        Expires
                      </label>
                      <input
                        id="expires-at"
                        form="shorten-form"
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
                    className="mt-2.5 text-xs font-medium text-[#C83710]"
                  >
                    {errorMessage}
                  </motion.p>
                )}
              </AnimatePresence>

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
                    className="mx-auto mt-3.5 max-w-[490px] text-left"
                  >
                    <Card className="overflow-hidden border-[#DBD7D2] bg-white shadow-[0_8px_24px_rgba(37,36,32,0.06)]">
                      <CardContent className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Badge className="border border-[#FFD4C2] bg-[#FFF4EE] text-[#C83710]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#E1501D]" />
                              Ready
                            </Badge>
                            <p className="truncate font-mono text-[13px] font-semibold text-[#252420]">
                              {latestResult.shortUrl}
                            </p>
                          </div>
                          <p className="truncate text-[11px] text-[#6D6C67]">
                            {latestResult.originalUrl}
                          </p>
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
                className="mt-5 flex flex-col items-center gap-4 sm:mt-7 sm:gap-5"
              >
                <Button
                  size="lg"
                  onClick={() => openAuth('register')}
                  className="h-10 rounded-full border border-[#DBD7D2] bg-white px-6 text-[13.5px] font-semibold text-[#252420] shadow-[0_4px_14px_rgba(37,36,32,0.05)] hover:bg-[#FFF4EE] hover:border-[#F0B89E]"
                >
                  Open Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>

                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[11.5px] font-medium text-[#54524E] sm:flex-nowrap sm:text-xs">
                  {CAPABILITIES.map(({ label, icon: Icon }) => (
                    <span key={label} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                      <Icon className="h-3.5 w-3.5 text-[#E1501D]" />
                      {label}
                    </span>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        </main>
      </div>
    </MotionConfig>
  )
}

export default App
