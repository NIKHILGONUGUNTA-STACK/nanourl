import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Copy, KeyRound, Plus, ShieldAlert, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  type ApiKeyCreated,
  type ApiKeyItem,
} from '@/lib/api'

interface ApiKeysViewProps {
  token: string
  workspaceId: number | null
}

const springSnappy = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
}

export function ApiKeysView({ token, workspaceId }: ApiKeysViewProps) {
  const [keys, setKeys] = useState<ApiKeyItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [newlyCreated, setNewlyCreated] = useState<ApiKeyCreated | null>(null)
  const [copiedNewKey, setCopiedNewKey] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listApiKeys(token, workspaceId)
      setKeys(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load API keys')
    } finally {
      setLoading(false)
    }
  }, [token, workspaceId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    setCreating(true)
    setError(null)
    try {
      const created = await createApiKey(token, { name: name.trim(), workspaceId })
      setNewlyCreated(created)
      setName('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create API key')
    } finally {
      setCreating(false)
    }
  }

  async function handleRevoke(id: number) {
    try {
      await revokeApiKey(token, id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke API key')
    }
  }

  async function copyRawKey(rawKey: string) {
    try {
      await navigator.clipboard.writeText(rawKey)
      setCopiedNewKey(true)
      window.setTimeout(() => setCopiedNewKey(false), 1800)
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <div className="mt-5 space-y-5">
      <Card>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-col gap-2.5 sm:flex-row">
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Key name (e.g. CI Pipeline, Mobile App)"
              className="h-10 flex-1 text-xs sm:text-sm"
            />
            <Button type="submit" disabled={creating} className="h-10">
              <Plus className="h-4 w-4" />
              {creating ? 'Generating...' : 'Generate API Key'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <AnimatePresence>
        {newlyCreated && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={springSnappy}
          >
            <Card className="border-amber-300 bg-amber-50/70">
              <CardContent className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-amber-950">
                      Copy your API key now — it will not be shown again
                    </p>
                    <p className="text-xs text-amber-800">
                      Send it via the <code className="font-mono">X-API-Key</code> request header.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <code className="flex-1 truncate rounded-md border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900">
                    {newlyCreated.rawKey}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => copyRawKey(newlyCreated.rawKey)}
                  >
                    {copiedNewKey ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Key
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-zinc-500">
            Loading API keys...
          </CardContent>
        </Card>
      ) : keys.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <KeyRound className="mx-auto h-6 w-6 text-zinc-400" />
            <p className="text-sm font-medium text-zinc-900">No API keys yet</p>
            <p className="text-xs text-zinc-500">
              Generate an API key to create and manage links programmatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {keys.map((item) => (
            <Card key={item.id} className="hover:border-zinc-300 transition-colors">
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-950">{item.name}</span>
                    <Badge variant={item.active ? 'success' : 'outline'}>
                      {item.active ? 'Active' : 'Revoked'}
                    </Badge>
                  </div>
                  <p className="font-mono text-xs text-zinc-500">
                    {item.keyPrefix}... · Created {new Date(item.createdAt).toLocaleDateString()}
                    {item.lastUsedAt
                      ? ` · Last used ${new Date(item.lastUsedAt).toLocaleDateString()}`
                      : ''}
                  </p>
                </div>

                {item.active && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    onClick={() => handleRevoke(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
