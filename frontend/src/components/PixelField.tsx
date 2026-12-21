import { motion } from 'motion/react'

interface PixelCell {
  col: number
  row: number
  color: string
  delay: number
  duration: number
}

const LEFT_PIXELS: PixelCell[] = [
  { col: 0, row: 1, color: '#DBD7D2', delay: 0.0, duration: 3.4 },
  { col: 1, row: 0, color: '#FFF1D6', delay: 0.8, duration: 4.1 },
  { col: 2, row: 2, color: '#FFD28A', delay: 1.5, duration: 3.8 },
  { col: 0, row: 3, color: '#FFE7B8', delay: 2.1, duration: 4.4 },
  { col: 3, row: 1, color: '#EDEBE6', delay: 0.4, duration: 3.6 },
  { col: 1, row: 4, color: '#FFE7B8', delay: 1.2, duration: 4.2 },
  { col: 2, row: 5, color: '#FFD28A', delay: 2.6, duration: 3.9 },
  { col: 0, row: 6, color: '#DBD7D2', delay: 0.6, duration: 4.6 },
  { col: 3, row: 4, color: '#FFF1D6', delay: 1.9, duration: 3.5 },
  { col: 1, row: 2, color: '#FFF1D6', delay: 2.8, duration: 4.0 },
  { col: 2, row: 0, color: '#FFE7B8', delay: 1.0, duration: 4.5 },
  { col: 3, row: 6, color: '#FFC464', delay: 0.3, duration: 4.3 },
]

const RIGHT_PIXELS: PixelCell[] = [
  { col: 3, row: 1, color: '#FFD28A', delay: 0.5, duration: 3.7 },
  { col: 2, row: 0, color: '#FFE7B8', delay: 1.4, duration: 4.2 },
  { col: 1, row: 2, color: '#DBD7D2', delay: 2.0, duration: 3.5 },
  { col: 3, row: 3, color: '#FFD28A', delay: 0.2, duration: 4.4 },
  { col: 0, row: 1, color: '#FFF1D6', delay: 1.7, duration: 3.9 },
  { col: 2, row: 4, color: '#FFE7B8', delay: 0.9, duration: 4.1 },
  { col: 1, row: 5, color: '#FFF1D6', delay: 2.4, duration: 3.8 },
  { col: 3, row: 6, color: '#DBD7D2', delay: 1.1, duration: 4.5 },
  { col: 0, row: 4, color: '#FFC464', delay: 2.7, duration: 3.6 },
  { col: 2, row: 2, color: '#EDEBE6', delay: 0.7, duration: 4.3 },
  { col: 1, row: 0, color: '#FFD28A', delay: 1.8, duration: 4.0 },
  { col: 0, row: 6, color: '#FFF1D6', delay: 0.1, duration: 4.6 },
]

function PixelCluster({ pixels, side }: { pixels: PixelCell[]; side: 'left' | 'right' }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-[60%] hidden -translate-y-1/2 select-none lg:grid lg:grid-cols-4 lg:gap-3 ${
        side === 'left' ? 'left-4 xl:left-10' : 'right-4 xl:right-10'
      }`}
    >
      {Array.from({ length: 28 }).map((_, idx) => {
        const col = idx % 4
        const row = Math.floor(idx / 4)
        const active = pixels.find((p) => p.col === col && p.row === row)

        if (!active) {
          return (
            <div
              key={idx}
              className="h-5 w-5 rounded-[4px] border border-[#DBD7D2]/35 bg-transparent xl:h-6 xl:w-6"
            />
          )
        }

        return (
          <motion.div
            key={idx}
            initial={{ opacity: 0.12, scale: 0.85 }}
            animate={{
              opacity: [0.12, 0.92, 0.25, 0.78, 0.12],
              scale: [0.85, 1, 0.9, 0.98, 0.85],
            }}
            transition={{
              duration: active.duration,
              delay: active.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            style={{ backgroundColor: active.color }}
            className="h-5 w-5 rounded-[4px] border border-[#DBD7D2]/40 xl:h-6 xl:w-6"
          />
        )
      })}
    </div>
  )
}

export function PixelField() {
  return (
    <>
      <PixelCluster pixels={LEFT_PIXELS} side="left" />
      <PixelCluster pixels={RIGHT_PIXELS} side="right" />
    </>
  )
}
