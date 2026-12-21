import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  ArrowRight,
  BarChart3,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  QrCode,
  RotateCcw,
  Route,
  ShieldCheck,
  X,
} from 'lucide-react'
import { AuthModal } from '@/components/AuthModal'
import { DashboardView } from '@/components/DashboardView'
import { LinkErrorView } from '@/components/LinkErrorView'
import { QrCodeModal } from '@/components/QrCodeModal'
import { Button } from '@/components/ui/button'
import { createShortUrl, type AuthSession, type RecentLinkItem } from '@/lib/api'

const RECENT_LINKS_STORAGE_KEY = 'nanourl.recent_links.v1'
const AUTH_STORAGE_KEY = 'nanourl.auth.v1'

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

function normalizeDestinationUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null
    return parsed.toString()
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
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSlowRequest, setIsSlowRequest] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [latestResult, setLatestResult] = useState<RecentLinkItem | null>(null)
  const [recentLinks, setRecentLinks] = useState<RecentLinkItem[]>(loadRecentLinks)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [qrOpen, setQrOpen] = useState(false)
  const urlFieldRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_LINKS_STORAGE_KEY, JSON.stringify(recentLinks.slice(0, 4)))
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  }, [recentLinks])

  useEffect(() => {
    if (!isSubmitting) return
    const timer = window.setTimeout(() => setIsSlowRequest(true), 4000)
    return () => window.clearTimeout(timer)
  }, [isSubmitting])

  async function handleShorten(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (latestResult) {
      await handleCopy(latestResult.shortUrl, latestResult.shortCode)
      return
    }

    setErrorMessage(null)

    const normalizedUrl = normalizeDestinationUrl(urlInput)
    if (!normalizedUrl) {
      setErrorMessage('Enter a valid URL (for example, https://example.com).')
      return
    }

    setIsSubmitting(true)
    setIsSlowRequest(false)
    try {
      const result = await createShortUrl({ url: normalizedUrl })
      const item: RecentLinkItem = {
        ...result,
        originalUrl: normalizedUrl,
        expiresAt: null,
        createdAt: new Date().toISOString(),
      }
      setLatestResult(item)
      setRecentLinks((prev) => [item, ...prev.filter((x) => x.shortCode !== item.shortCode)].slice(0, 4))
      setCopiedCode(null)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setIsSubmitting(false)
      setIsSlowRequest(false)
    }
  }

  function handleReset() {
    setLatestResult(null)
    setUrlInput('')
    setErrorMessage(null)
    setCopiedCode(null)
    window.setTimeout(() => urlFieldRef.current?.focus(), 0)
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

              {/* Pure White Pill URL Field: idle -> loading -> nanoed URL + Copy */}
              <motion.form
                onSubmit={handleShorten}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto mt-6 w-full max-w-[490px] sm:mt-7"
              >
                <div className="relative overflow-hidden rounded-full border border-white/80 bg-white p-1.5 pl-4 shadow-[0_14px_36px_rgba(118,16,0,0.22),0_2px_6px_rgba(37,36,32,0.06)] transition-all focus-within:ring-4 focus-within:ring-white/45">
                  <div className="flex items-center gap-2">
                    <AnimatePresence mode="wait" initial={false}>
                      {isSubmitting ? (
                        <motion.span
                          key="icon-loading"
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          transition={{ duration: 0.15 }}
                          className="flex shrink-0 items-center text-[#E1501D]"
                        >
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </motion.span>
                      ) : latestResult ? (
                        <motion.span
                          key="icon-ready"
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          transition={{ duration: 0.15 }}
                          className="flex shrink-0 items-center text-[#E1501D]"
                        >
                          <Check className="h-4 w-4 stroke-[2.5]" />
                        </motion.span>
                      ) : (
                        <motion.span
                          key="icon-idle"
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          transition={{ duration: 0.15 }}
                          className="flex shrink-0 items-center text-[#6D6C67]"
                        >
                          <Link2 className="h-4 w-4" />
                        </motion.span>
                      )}
                    </AnimatePresence>

                    <input
                      ref={urlFieldRef}
                      type="text"
                      inputMode="url"
                      value={latestResult ? latestResult.shortUrl : urlInput}
                      readOnly={Boolean(latestResult) || isSubmitting}
                      onFocus={(e) => {
                        if (latestResult) e.currentTarget.select()
                      }}
                      onChange={(e) => {
                        if (errorMessage) setErrorMessage(null)
                        setUrlInput(e.target.value)
                      }}
                      placeholder="Paste your long link here..."
                      aria-label={latestResult ? 'Shortened URL' : 'Destination URL'}
                      autoComplete="url"
                      spellCheck={false}
                      className={`h-9 min-w-0 flex-1 bg-transparent font-mono text-xs placeholder:font-sans placeholder:text-[#888681] focus:outline-none sm:h-10 sm:text-[13.5px] ${
                        isSubmitting
                          ? 'text-[#6D6C67]'
                          : latestResult
                            ? 'font-semibold text-[#252420]'
                            : 'text-[#252420]'
                      }`}
                    />

                    {latestResult && !isSubmitting && (
                      <button
                        type="button"
                        onClick={handleReset}
                        aria-label="Clear and shorten another URL"
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#888681] transition-colors hover:bg-[#EDEBE6] hover:text-[#252420] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <motion.button
                      layout
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#252420] px-5 text-xs font-semibold text-[#F3F1EC] transition-colors hover:bg-[#3C3A36] active:scale-[0.97] disabled:opacity-90 cursor-pointer sm:h-10 sm:px-6 sm:text-[13.5px]"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {isSubmitting ? (
                          <motion.span
                            key="btn-loading"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.14 }}
                            className="inline-flex items-center gap-1.5"
                          >
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFD28A]" />
                            Nanoing...
                          </motion.span>
                        ) : latestResult ? (
                          copiedCode === latestResult.shortCode ? (
                            <motion.span
                              key="btn-copied"
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.14 }}
                              className="inline-flex items-center gap-1.5"
                            >
                              <Check className="h-3.5 w-3.5 text-[#FFD28A]" />
                              Copied
                            </motion.span>
                          ) : (
                            <motion.span
                              key="btn-copy"
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.14 }}
                              className="inline-flex items-center gap-1.5"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Copy
                            </motion.span>
                          )
                        ) : (
                          <motion.span
                            key="btn-nano"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.14 }}
                          >
                            nano it!
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  </div>

                  {/* Subtle animated loading shimmer sweeping along the pill bottom */}
                  <AnimatePresence>
                    {isSubmitting && (
                      <motion.div
                        aria-hidden="true"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[#FFE8D8]"
                      >
                        <div className="pill-loading-bar h-full w-1/3 rounded-full bg-gradient-to-r from-[#E1501D] via-[#F10000] to-[#FF8A50]" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.form>
            </div>
          </section>

          {/* Lower Paper Canvas: Status/Actions, Open Dashboard & Capabilities */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-start bg-[#F3F1EC] px-5 pt-4 pb-6 sm:px-6 sm:pt-5 sm:pb-8">
            <div className="mx-auto w-full max-w-[540px] text-center">
              <AnimatePresence mode="wait">
                {errorMessage ? (
                  <motion.p
                    key="status-error"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="text-xs font-medium text-[#C83710]"
                  >
                    {errorMessage}
                  </motion.p>
                ) : isSubmitting && isSlowRequest ? (
                  <motion.p
                    key="status-slow"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="text-xs font-medium text-[#6D6C67]"
                  >
                    Waking up server — first request can take a moment...
                  </motion.p>
                ) : latestResult ? (
                  <motion.div
                    key="status-actions"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#54524E]"
                  >
                    <button
                      type="button"
                      onClick={() => setQrOpen(true)}
                      className="inline-flex items-center gap-1.5 transition-colors hover:text-[#252420] cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[#E1501D]" />
                      QR code
                    </button>
                    <a
                      href={latestResult.shortUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 transition-colors hover:text-[#252420]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#E1501D]" />
                      Open link
                    </a>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center gap-1.5 transition-colors hover:text-[#252420] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Shorten another
                    </button>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Open Dashboard CTA + Single-Line Brand Capabilities */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="mt-5 flex flex-col items-center gap-4 sm:mt-6 sm:gap-5"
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
