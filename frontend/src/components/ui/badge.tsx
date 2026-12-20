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
        variant === 'default' && 'bg-[#EDEBE6] text-[#54524E]',
        variant === 'success' && 'bg-[#EEF6FF] text-[#1E40AF] border border-[#BFDBFE]',
        variant === 'outline' && 'border border-[#DBD7D2] bg-white text-[#6D6C67]',
        className,
      )}
      {...props}
    />
  )
}
