import { clsx } from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  children: ReactNode
}

export function Button({ variant = 'ghost', size = 'md', className, children, ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 disabled:pointer-events-none',
        {
          'bg-accent hover:bg-accent-hover text-white': variant === 'primary',
          'hover:bg-raised text-secondary hover:text-primary': variant === 'ghost',
          'bg-danger/10 hover:bg-danger/20 text-danger': variant === 'danger',
          'text-xs px-2 py-1': size === 'sm',
          'text-sm px-3 py-1.5': size === 'md',
        },
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
