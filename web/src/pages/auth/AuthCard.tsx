import type { ReactNode } from 'react';

interface Props {
  title: string;
  lead?: string;
  children: ReactNode;
}

export function AuthCard({ title, lead, children }: Props) {
  return (
    <>
      <span aria-hidden className="dunari-auth-card-surface" />
      <h2>{title}</h2>
      {lead && <p className="dunari-auth-lead">{lead}</p>}
      <div className="dunari-auth-form">{children}</div>
    </>
  );
}

export function AuthLink({ label, to }: { label: string; to(): void }) {
  return (
    <button type="button" className="dunari-auth-switch" onClick={to}>
      {label}
    </button>
  );
}
