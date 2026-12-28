import type { ReactNode } from 'react'
import { useSeo } from '../lib/seo'

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="logo">
      <rect width="24" height="24" rx="7" fill="var(--accent)" />
      <path
        d="M7.5 12.4 10.6 15.5 16.8 8.8"
        fill="none"
        stroke="var(--text-on-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: ReactNode
  children?: ReactNode
}) {
  // Every page header belongs to a signed-in page: titled, never indexed.
  useSeo({ title })
  return (
    <header className="page-header">
      <div className="grow">
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </header>
  )
}
