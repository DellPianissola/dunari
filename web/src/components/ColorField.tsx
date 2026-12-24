import { useState } from 'react';
import { ColorInput } from '@mantine/core';
import {
  CATEGORY_COLORS,
  type CategoryColor,
  customColorOf,
  isCustomColor,
} from '@dunari/core/lib/categories';
import { CATEGORY_TEXTS, COLOR_LABELS } from '@dunari/core/lib/categoryForms';
import { categoryColor } from '../theme';
import { ChoiceGroup } from './EntryFormParts';

const PALETTE_OPTIONS = CATEGORY_COLORS.map((color) => ({
  value: color,
  label: COLOR_LABELS[color],
  tone: categoryColor(color),
  icon: <i aria-hidden className="dunari-swatch" />,
}));

interface Props {
  value: CategoryColor;
  onChange(color: CategoryColor): void;
}

export function ColorField({ value, onChange }: Props) {
  const [typed, setTyped] = useState(isCustomColor(value) ? value : '');

  return (
    <>
      <ChoiceGroup
        compact
        legend={CATEGORY_TEXTS.color}
        options={PALETTE_OPTIONS}
        value={value}
        onChange={(color) => {
          setTyped('');
          onChange(color as CategoryColor);
        }}
      />
      <ColorInput
        label={CATEGORY_TEXTS.customColor}
        placeholder={CATEGORY_TEXTS.colorPlaceholder}
        size="md"
        format="hex"
        value={typed}
        onChange={(text) => {
          setTyped(text);
          const color = customColorOf(text);
          if (color) onChange(color);
        }}
      />
    </>
  );
}
