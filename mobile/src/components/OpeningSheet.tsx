import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import {
  buildOpening,
  OPENING_TEXTS,
  openingFormOf,
  openingOf,
} from '@dunari/core/lib/objectives';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  AmountField,
  EntryForm,
  EntrySheet,
  useFormValues,
} from './EntrySheet';
import { Explained } from './Explained';

interface Props {
  visible: boolean;
  month: YearMonth;
  onClose: () => void;
}

export function OpeningSheet({ visible, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={OPENING_TEXTS.open}
      targetId={null}
      onClose={onClose}
    >
      <OpeningForm month={month} onClose={onClose} />
    </EntrySheet>
  );
}

function OpeningForm({ month, onClose }: Omit<Props, 'visible'>) {
  const { openingBalances, saveOpening, removeOpening } = useSpace();
  const opening = openingOf(openingBalances);
  const { values, set } = useFormValues(() => openingFormOf(opening));
  const from = opening?.month ?? month;

  return (
    <EntryForm
      built={buildOpening(values, from)}
      labels={OPENING_TEXTS}
      onSave={saveOpening}
      onRemove={opening ? removeOpening : undefined}
      onClose={onClose}
    >
      <AmountField
        label={OPENING_TEXTS.amount}
        keyboardType="numbers-and-punctuation"
        value={values.amount}
        onChangeText={(amount) => set({ amount })}
      />
      <Explained
        label={`${OPENING_TEXTS.from} ${monthLabel(from)}`}
        text={OPENING_TEXTS.hint}
      />
    </EntryForm>
  );
}
