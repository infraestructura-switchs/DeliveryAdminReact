import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function Panel({ title, icon: Icon, action, className = '', children }: {
  title: string; icon: LucideIcon; action?: ReactNode; className?: string; children: ReactNode
}) {
  return (
    <section className={'panel '+className} aria-label={title}>
      <header className="panel-head"><h2><Icon aria-hidden="true" />{title}</h2>{action}</header>
      {children}
    </section>
  )
}
