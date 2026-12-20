import type { ReactNode } from 'react';

interface Props {
  title: string;
  nav: ReactNode;
  action?: ReactNode;
}

export function PageHeader({ title, nav, action }: Props) {
  return (
    <header className="dunari-page-header">
      <h1>{title}</h1>
      {nav}
      {action && <div className="dunari-page-action">{action}</div>}
    </header>
  );
}

export function Card({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`dunari-card ${className ?? ''}`.trim()}>
      {title && (
        <header>
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
