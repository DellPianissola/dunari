import { useState } from 'react';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import { Button } from './Button';

export function RemoveButton({ onRemove }: { onRemove: () => void }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <Button
      label={confirming ? ENTRY_TEXTS.confirmRemove : ENTRY_TEXTS.remove}
      onPress={confirming ? onRemove : () => setConfirming(true)}
      variant="danger"
      icon="trash-can-outline"
    />
  );
}
