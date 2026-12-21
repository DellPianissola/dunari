import type { ObjectiveView } from '@dunari/contracts/ledger';
import {
  buildObjective,
  emptyObjectiveForm,
  OBJECTIVE_TEXTS,
  objectiveFormOf,
} from '@dunari/core/lib/objectives';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { Choice } from './Choice';
import {
  AmountField,
  EntryForm,
  EntrySheet,
  NameField,
  useFormValues,
} from './EntrySheet';

const FEATURED = 'yes';
const PLAIN = 'no';
const FEATURED_OPTIONS = [
  { value: FEATURED, label: OBJECTIVE_TEXTS.yes },
  { value: PLAIN, label: OBJECTIVE_TEXTS.no },
];

interface Props {
  visible: boolean;
  objective: ObjectiveView | null;
  onClose: () => void;
}

export function ObjectiveSheet({ visible, objective, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={
        objective ? OBJECTIVE_TEXTS.editObjective : OBJECTIVE_TEXTS.newObjective
      }
      targetId={objective?.id ?? null}
      onClose={onClose}
    >
      <ObjectiveForm objective={objective} onClose={onClose} />
    </EntrySheet>
  );
}

function ObjectiveForm({ objective, onClose }: Omit<Props, 'visible'>) {
  const { objectives, saveObjective, removeObjective } = useSpace();
  const { values, set } = useFormValues(() =>
    objective ? objectiveFormOf(objective) : emptyObjectiveForm(objectives),
  );

  return (
    <EntryForm
      built={buildObjective(values)}
      labels={OBJECTIVE_TEXTS}
      onSave={(fields) => saveObjective(objective?.id ?? null, fields)}
      onRemove={objective ? () => removeObjective(objective.id) : undefined}
      onClose={onClose}
    >
      <NameField
        value={values.name}
        onChangeText={(name) => set({ name })}
        placeholder={OBJECTIVE_TEXTS.namePlaceholder}
      />
      <AmountField
        label={OBJECTIVE_TEXTS.target}
        value={values.target}
        onChangeText={(target) => set({ target })}
      />
      <Choice
        label={OBJECTIVE_TEXTS.featured}
        layout="segments"
        options={FEATURED_OPTIONS}
        value={values.featured ? FEATURED : PLAIN}
        onChange={(choice) => set({ featured: choice === FEATURED })}
      />
    </EntryForm>
  );
}
