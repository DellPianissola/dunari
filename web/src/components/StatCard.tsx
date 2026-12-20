import type { Icon } from '@tabler/icons-react';
import { formatCents } from '@dunari/core/lib/money';
import { ICON_SIZE } from '../theme';
import { Card } from './PageHeader';

interface Props {
  label: string;
  cents: number;
  tone: 'positive' | 'accent' | 'balance';
  icon?: Icon;
}

export function StatCard({ label, cents, tone, icon: StatIcon }: Props) {
  const balanceTone = cents < 0 ? 'negative' : undefined;
  return (
    <Card className="dunari-stat">
      <p className="dunari-eyebrow">
        {StatIcon && <StatIcon aria-hidden size={ICON_SIZE.md} />}
        {label}
      </p>
      <p
        className="dunari-figure"
        data-size="lg"
        data-tone={tone === 'balance' ? balanceTone : tone}
      >
        {formatCents(cents)}
      </p>
    </Card>
  );
}
