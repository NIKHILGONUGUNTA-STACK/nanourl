import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  FolderKanban,
  Link2,
  Lock,
  Menu,
  QrCode,
  Route,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { AuthModal } from '@/components/AuthModal'
import { DashboardView } from '@/components/DashboardView'
import { LinkErrorView } from '@/components/LinkErrorView'
import { QrCodeModal } from '@/components/QrCodeModal'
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
    return Array.isArray(parsed) ? (parsed as RecentLinkItem[]).slice(0, 5) : []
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_LINKS_STORAGE_KEY, JSON.stringify(recentLinks.slice(0, 5)))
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
      setRecentLinks((prev) => [item, ...prev.filter((x) => x.shortCode !== item.shortCode)].slice(0, 5))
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
      // Fallback: ignore if clipboard is blocked.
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
      // Ignore storage errors
    }
    setViewMode('dashboard')
  }

  function handleSignOut() {
    setSession(null)
    setViewMode('quick')
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // Ignore storage errors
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
    <div className="min-h-screen bg-dot-grid text-zinc-950 flex flex-col">
      {/* Floating Rounded-Corner Navbar */}
      <div className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-4">
        <header className="mx-auto flex h-14 max-w-5xl items-center justify-between rounded-2xl border border-zinc-200/90 bg-white/90 px-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] backdrop-blur-md sm:h-15 sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <a href="/" className="flex items-center gap-2 font-semibold tracking-tight text-zinc-950">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white">
                <Link2 className="h-4 w-4" />
              </span>
              <span className="text-base">NanoURL</span>
            </a>
          </div>

          <nav className="hidden items-center gap-6 text-sm text-zinc-500 md:flex">
            <a href="#shortener" className="transition-colors hover:text-zinc-900">
              Shorten
            </a>
            <a href="#capabilities" className="transition-colors hover:text-zinc-900">
              Features
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {session ? (
              <Button size="sm" className="rounded-xl" onClick={() => setViewMode('dashboard')}>
                Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button size="sm" className="rounded-xl px-4" onClick={() => openAuth('login')}>
                Sign in
              </Button>
            )}
          </div>
        </header>
      </div>

      {/* Left 3-Bar Slide-Out Menu Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-zinc-950/35 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={springSnappy}
              className="relative z-10 flex h-full w-72 flex-col border-r border-zinc-200 bg-white p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-zinc-950">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white">
                    <Link2 className="h-4 w-4" />
                  </span>
                  NanoURL
                </span>
                <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="mt-6 flex-1 space-y-1 text-sm">
                <a
                  href="#shortener"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 font-medium text-zinc-800 hover:bg-zinc-100"
                >
                  Quick Shortener
                </a>
                <a
                  href="#capabilities"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 font-medium text-zinc-800 hover:bg-zinc-100"
                >
                  Features
                </a>
              </div>

              <div className="space-y-2 border-t border-zinc-200 pt-4">
                {session ? (
                  <Button
                    className="w-full"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      setViewMode('dashboard')
                    }}
                  >
                    Open Dashboard
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setMobileMenuOpen(false)
                        openAuth('login')
                      }}
                    >
                      Sign in
                    </Button>
                    <Button
                      className="w-full"
                      onClick={() => {
                        setMobileMenuOpen(false)
                        openAuth('register')
                      }}
                    >
                      Create free account
                    </Button>
                  </>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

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

      {/* Hero + Auth-less Quick Shortener */}
      <main id="shortener" className="bg-dot-grid flex-1">
        <div className="mx-auto max-w-5xl px-4 pt-10 pb-14 sm:px-6 sm:pt-16 sm:pb-20">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-2xl text-center"
          >
            <Badge variant="outline" className="mb-4 bg-white">
              <Sparkles className="h-3 w-3 text-blue-600" />
              No sign-up required to shorten
            </Badge>

            <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.1]">
              Shorten links in seconds.
              <span className="block text-zinc-500">Track every click when you&apos;re ready.</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-zinc-600 sm:text-base">
              Paste any long URL for an instant short link, or sign in to monitor traffic, set expirations, and organize
              campaigns.
            </p>
          </motion.div>

          {/* Quick Shortener Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-8 max-w-3xl"
          >
            <Card className="border-zinc-200/90 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <CardContent>
                <form onSubmit={handleShorten} className="space-y-3">
                  {/* Mobile stacked -> Desktop single-row flex */}
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Link2 className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                      <Input
                        type="url"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://example.com/products/smartphones/specs"
                        aria-label="Destination URL"
                        className="pl-10 font-mono text-xs sm:text-sm"
                      />
                    </div>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant={showExpiration ? 'subtle' : 'outline'}
                        onClick={() => setShowExpiration((prev) => !prev)}
                        className="h-11 shrink-0 px-3 text-xs sm:text-sm"
                        aria-expanded={showExpiration}
                      >
                        <CalendarClock className="h-4 w-4 text-zinc-500" />
                        <span>Expires</span>
                      </Button>

                      <Button
                        type="submit"
                        disabled={isSubmitting}
                        className="h-11 flex-1 sm:flex-initial sm:px-6"
                      >
                        {isSubmitting ? 'Shortening...' : 'Nano'}
                      </Button>
                    </div>
                  </div>

                  {/* Animated Expiration Picker */}
                  <AnimatePresence initial={false}>
                    {showExpiration && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={springSnappy}
                        className="overflow-hidden"
                      >
                        <div className="flex flex-col gap-2 rounded-md border border-zinc-200 bg-zinc-50/80 p-3 sm:flex-row sm:items-center sm:justify-between">
                          <label htmlFor="expires-at" className="text-xs font-medium text-zinc-700">
                            Optional expiration (local time)
                          </label>
                          <Input
                            id="expires-at"
                            type="datetime-local"
                            value={expiresAtLocal}
                            onChange={(e) => setExpiresAtLocal(e.target.value)}
                            className="h-9 w-full bg-white text-xs sm:w-64"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Validation / API Error */}
                  <AnimatePresence>
                    {errorMessage && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="text-xs font-medium text-rose-600"
                      >
                        {errorMessage}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </form>
              </CardContent>
            </Card>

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
                  className="mt-4"
                >
                  <Card className="overflow-hidden border-zinc-200">
                    <CardContent className="space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="success">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Active
                            </Badge>
                            {latestResult.expiresAt && (
                              <span className="text-xs text-zinc-500">
                                Expires {new Date(latestResult.expiresAt).toLocaleString()}
                              </span>
                            )}
                          </div>

                          <p className="truncate font-mono text-sm font-semibold text-zinc-950 sm:text-base">
                            {latestResult.shortUrl}
                          </p>
                          <p className="truncate text-xs text-zinc-500">{latestResult.originalUrl}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            onClick={() => handleCopy(latestResult.shortUrl, latestResult.shortCode)}
                            className="flex-1 sm:flex-initial"
                          >
                            <AnimatePresence mode="wait" initial={false}>
                              {copiedCode === latestResult.shortCode ? (
                                <motion.span
                                  key="copied"
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.8 }}
                                  transition={{ duration: 0.15 }}
                                  className="inline-flex items-center gap-1.5"
                                >
                                  <Check className="h-4 w-4 text-emerald-400" />
                                  Copied
                                </motion.span>
                              ) : (
                                <motion.span
                                  key="copy"
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.8 }}
                                  transition={{ duration: 0.15 }}
                                  className="inline-flex items-center gap-1.5"
                                >
                                  <Copy className="h-4 w-4" />
                                  Copy Link
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-10 w-10"
                            onClick={() => setQrOpen(true)}
                            aria-label="Show QR code"
                          >
                            <QrCode className="h-4 w-4" />
                          </Button>

                          <a
                            href={latestResult.shortUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open shortened URL"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-950"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </div>
                      </div>
                    </CardContent>

                    {/* Subtle Auth Nudge Footer */}
                    <div className="flex flex-col gap-2 border-t border-zinc-200 bg-zinc-50/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-600">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span>Want click counts, editable destinations &amp; campaign tags?</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openAuth('register')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        Sign in to save &amp; monitor
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Recent Links (Browser Session) */}
            <AnimatePresence>
              {recentLinks.length > 0 && (
                <motion.section
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-6 space-y-2.5"
                >
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-medium tracking-wide text-zinc-500 uppercase">
                      Your recent links (this browser)
                    </h2>
                    <button
                      type="button"
                      onClick={() => setRecentLinks([])}
                      className="text-xs text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="space-y-2">
                    {recentLinks.map((item) => (
                      <motion.div
                        key={item.shortCode}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={springSnappy}
                        className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-medium text-zinc-900 sm:text-sm">
                            {item.shortUrl}
                          </p>
                          <p className="truncate text-xs text-zinc-500">{item.originalUrl}</p>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Copy ${item.shortUrl}`}
                          onClick={() => handleCopy(item.shortUrl, item.shortCode)}
                        >
                          {copiedCode === item.shortCode ? (
                            <Check className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </motion.div>
                    ))}
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Feature Preview Strip */}
          <section
            id="capabilities"
            className="mx-auto mt-14 grid max-w-5xl grid-cols-1 gap-4 sm:mt-20 sm:grid-cols-2 lg:grid-cols-4"
          >
            <motion.div
              whileHover={{ y: -2 }}
              transition={springSnappy}
              className="rounded-xl border border-zinc-200 bg-white p-5"
            >
              <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-md bg-zinc-100 text-zinc-900">
                <Zap className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-950">Instant Shortening</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Paste any URL and hit Nano with zero sign-up. Built for low-latency 302 redirects.
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={springSnappy}
              className="rounded-xl border border-zinc-200 bg-white p-5"
            >
              <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                <BarChart3 className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-950">Traffic Analytics</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Monitor clicks over time, top referrers, devices, and countries in real time.
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={springSnappy}
              className="rounded-xl border border-zinc-200 bg-white p-5"
            >
              <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-md bg-indigo-50 text-indigo-600">
                <Route className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-950">Smart Routing</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Route visitors dynamically by device, country, or language with fallback safety.
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={springSnappy}
              className="rounded-xl border border-zinc-200 bg-white p-5"
            >
              <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
                <FolderKanban className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-950">Campaigns &amp; API Keys</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Organize folders, attach UTM campaigns, generate QR codes, and automate via API.
              </p>
            </motion.div>
          </section>
        </div>
      </main>
    </div>
  )
}

export default App
