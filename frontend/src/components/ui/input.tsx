import * as React from 'react'
import { cn } from '@/lib/utils'

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        'flex h-11 w-full rounded-md border border-[#DBD7D2] bg-[#EDEBE6]/60 px-3 py-2 text-sm text-[#252420] placeholder:text-[#888681] transition-colors focus-visible:outline-none focus-visible:border-[#A3A19D] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#93C5FD]/30 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
)
Input.displayName = 'Input'
