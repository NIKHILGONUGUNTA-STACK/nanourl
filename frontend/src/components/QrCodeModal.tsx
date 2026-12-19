import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import QRCode from 'qrcode'
import { Download, QrCode, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface QrCodeModalProps {
  open: boolean
  shortCode: string
  shortUrl: string
  onClose: () => void
}

const springSnappy = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
}

export function QrCodeModal({ open, shortCode, shortUrl, onClose }: QrCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !shortUrl) return
    let cancelled = false
    QRCode.toDataURL(shortUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#09090b', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [open, shortUrl])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={springSnappy}
            className="relative z-10 w-full max-w-xs rounded-xl border border-zinc-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-zinc-700" />
                <h2 className="text-sm font-semibold text-zinc-950">QR Code</h2>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              {dataUrl ? (
                <img
                  src={dataUrl}
                  alt={`QR code for ${shortUrl}`}
                  className="h-52 w-52 rounded-md bg-white p-2"
                />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center text-xs text-zinc-400">
                  Generating QR...
                </div>
              )}
              <p className="mt-3 max-w-full truncate font-mono text-xs text-zinc-600">{shortUrl}</p>
            </div>

            {dataUrl && (
              <a
                href={dataUrl}
                download={`nanourl-${shortCode}.png`}
                className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-zinc-900 px-4 text-sm font-medium text-zinc-50 transition-colors hover:bg-zinc-800"
              >
                <Download className="h-4 w-4" />
                Download PNG
              </a>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
