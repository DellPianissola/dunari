import { useState } from 'react';
import {
  CREATE,
  CREATE_TEXTS,
  type CreateKind,
  createOption,
} from '@dunari/core/lib/quickCreate';
import { useTheme } from '../theme/theme';
import { CategoryForm } from './CategoriesPanel';
import type { SelectOption } from './Option';
import { MethodForm } from './PaymentMethodsPanel';

const FORM = '0';
const CREATING = '1';

export function useCreateOption() {
  const { colors } = useTheme();
  return <T extends string>(
    kind: CreateKind,
    options: SelectOption<T>[],
  ): SelectOption<T | typeof CREATE>[] => [
    ...options,
    { ...createOption(kind), icon: 'plus', tone: colors.accent },
  ];
}

export interface Pending<D> {
  kind: CreateKind;
  draft: D;
  filled: (draft: D, id: string) => D;
}

interface State<D> {
  draft: D | null;
  pending: Pending<D> | null;
}

// Sheet remounts its content on every step: what was typed lives here.
export function useQuickCreate<D>(visible: boolean, title: string) {
  const [state, setState] = useState<State<D>>({ draft: null, pending: null });
  const { draft, pending } = state;
  if (!visible && (draft !== null || pending)) {
    setState({ draft: null, pending: null });
  }
  const back = () => setState((current) => ({ ...current, pending: null }));
  const Form = pending?.kind === 'category' ? CategoryForm : MethodForm;

  return {
    draft,
    open: (next: Pending<D>) => setState({ draft: next.draft, pending: next }),
    sheet: pending
      ? {
          title: CREATE_TEXTS[pending.kind].title,
          step: CREATING,
          onBack: back,
        }
      : { title, step: FORM },
    form: pending ? (
      <Form
        target={null}
        onSaved={(id) =>
          setState({ draft: pending.filled(pending.draft, id), pending: null })
        }
        onDone={back}
      />
    ) : null,
  };
}
