import type { Icon } from '@tabler/icons-react';
import { ICON_SIZE } from '../theme';
import { Cents } from './Cents';
import { Card } from './PageHeader';

interface Props {
  label: string;
  cents: number;
  tone: 'positive' | 'accent' | 'balance';
  icon?: Icon;
  caption?: string;
}

export function StatCard({
  label,
  cents,
  tone,
  icon: StatIcon,
  caption,
}: Props) {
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
        <Cents value={cents} />
      </p>
      {caption && <p className="dunari-caption">{caption}</p>}
    </Card>
  );
}
