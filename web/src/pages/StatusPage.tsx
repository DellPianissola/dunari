import { Button } from '@mantine/core';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { BrandMark } from '../components/brand/BrandMark';
import './status.css';

const MARK_SIZE = 56;

export function Splash() {
  return (
    <div className="dunari-status" aria-busy>
      <BrandMark size={MARK_SIZE} />
    </div>
  );
}

export function Unreachable({
  title,
  lead,
  onRetry,
}: {
  title: string;
  lead?: string;
  onRetry(): void;
}) {
  return (
    <div className="dunari-status">
      <BrandMark size={MARK_SIZE} />
      <h1>{title}</h1>
      {lead && <p>{lead}</p>}
      <Button onClick={onRetry}>{ACCOUNT_TEXTS.retry}</Button>
    </div>
  );
}
