import { AlertTriangle, ArrowLeft, Link2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

interface LinkErrorViewProps {
  reason: 'expired' | 'inactive' | 'not-found'
  onBackHome: () => void
}

const COPY: Record<LinkErrorViewProps['reason'], { code: string; title: string; detail: string }> = {
  expired: {
    code: '410 Gone',
    title: 'This link has expired',
    detail: 'The creator set an expiration time on this NanoURL link, and it is no longer active.',
  },
  inactive: {
    code: '410 Gone',
    title: 'This link is no longer active',
    detail: 'This shortened link has been deactivated by its owner or flagged for safety.',
  },
  'not-found': {
    code: '404 Not Found',
    title: 'Short link not found',
    detail: 'We could not find a destination for this short code. Double-check the URL and try again.',
  },
}

export function LinkErrorView({ reason, onBackHome }: LinkErrorViewProps) {
  const copy = COPY[reason]
  return (
    <div className="min-h-screen bg-dot-grid flex flex-col items-center justify-center p-4">
      <Card className="w-full max-w-md border-zinc-200 shadow-sm">
        <CardContent className="p-6 text-center space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <p className="font-mono text-xs font-medium text-zinc-400 uppercase">{copy.code}</p>
            <h1 className="text-lg font-bold text-zinc-950">{copy.title}</h1>
            <p className="text-xs leading-relaxed text-zinc-500">{copy.detail}</p>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-zinc-900 px-4 text-sm font-medium text-zinc-50 hover:bg-zinc-800 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Create your own short links on NanoURL
          </button>
        </CardContent>
      </Card>
      <div className="mt-6 flex items-center gap-1.5 text-xs text-zinc-400">
        <Link2 className="h-3.5 w-3.5" />
        <span>NanoURL</span>
      </div>
    </div>
  )
}
