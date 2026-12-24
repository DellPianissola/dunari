import { useState } from 'react';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { useSettle } from '../motion';
import { Button } from './Button';
import { MutedLine } from './Card';

export interface RemoveLabels {
  remove: string;
  confirmRemove: string;
  removeHint?: string;
}

interface Props {
  onRemove: () => void;
  labels?: RemoveLabels;
}

export function RemoveButton({ onRemove, labels = ENTRY_TEXTS }: Props) {
  const [confirming, setConfirming] = useState(false);
  const settle = useSettle();
  const ask = () => {
    settle();
    setConfirming(true);
  };

  return (
    <>
      {confirming && labels.removeHint ? (
        <MutedLine text={labels.removeHint} />
      ) : null}
      <Button
        label={confirming ? labels.confirmRemove : labels.remove}
        onPress={confirming ? onRemove : ask}
        variant="danger"
        icon="trash-can-outline"
      />
    </>
  );
}
