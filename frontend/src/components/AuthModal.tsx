import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Eye, EyeOff, Link2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { loginUser, registerUser, type AuthSession } from '@/lib/api'

interface AuthModalProps {
  open: boolean
  initialMode?: 'login' | 'register'
  onClose: () => void
  onAuthenticated: (session: AuthSession) => void
}

const springSnappy = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
}

export function AuthModal({ open, initialMode = 'login', onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      const session =
        mode === 'login'
          ? await loginUser({ email: email.trim(), password })
          : await registerUser({
              email: email.trim(),
              password,
              ...(workspaceName.trim() ? { workspaceName: workspaceName.trim() } : {}),
            })
      onAuthenticated(session)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[2px]"
          />

          {/* Dialog Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={springSnappy}
            className="relative z-10 w-full max-w-md rounded-t-2xl border border-zinc-200 bg-white p-6 shadow-xl sm:rounded-xl"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 text-white">
                  <Link2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">
                    {mode === 'login' ? 'Welcome back' : 'Create your workspace'}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {mode === 'login'
                      ? 'Sign in to monitor clicks, campaigns & link lifecycle.'
                      : 'Free workspace with click tracking, folders & campaigns.'}
                  </p>
                </div>
              </div>

              <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Segmented Tab Switcher with layoutId pill */}
            <div className="mt-5 grid grid-cols-2 rounded-lg bg-zinc-100 p-1">
              {(['login', 'register'] as const).map((tab) => {
                const active = mode === tab
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab)
                      setError(null)
                    }}
                    className="relative py-1.5 text-xs font-medium transition-colors cursor-pointer"
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-tab-pill"
                        transition={springSnappy}
                        className="absolute inset-0 rounded-md bg-white shadow-xs"
                      />
                    )}
                    <span className={active ? 'relative z-10 text-zinc-950' : 'relative z-10 text-zinc-500'}>
                      {tab === 'login' ? 'Sign in' : 'Create account'}
                    </span>
                  </button>
                )
              })}
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="text-xs font-medium text-zinc-700">
                  Email
                </label>
                <Input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="text-xs font-medium text-zinc-700">
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={springSnappy}
                    className="overflow-hidden"
                  >
                    <div className="space-y-1.5 pt-0.5">
                      <label htmlFor="auth-workspace" className="text-xs font-medium text-zinc-700">
                        Workspace name <span className="text-zinc-400">(optional)</span>
                      </label>
                      <Input
                        id="auth-workspace"
                        type="text"
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        placeholder="e.g. Marketing Team"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                  >
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>

              <Button type="submit" disabled={isSubmitting} className="w-full h-11 mt-1">
                {isSubmitting
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating workspace...'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </Button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
