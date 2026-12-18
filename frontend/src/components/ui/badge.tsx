import * as React from 'react'
import { cn } from '@/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'outline'
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        variant === 'default' && 'bg-zinc-100 text-zinc-700',
        variant === 'success' && 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
        variant === 'outline' && 'border border-zinc-200 bg-white text-zinc-600',
        className,
      )}
      {...props}
    />
  )
}
