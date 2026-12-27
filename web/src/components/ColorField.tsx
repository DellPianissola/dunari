import { useState } from 'react';
import { ColorInput, useComputedColorScheme } from '@mantine/core';
import {
  CATEGORY_COLORS,
  type CategoryColor,
  customColorOf,
  isCustomColor,
} from '@dunari/core/lib/categories';
import { CATEGORY_TEXTS, COLOR_LABELS } from '@dunari/core/lib/categoryForms';
import { categoryHex } from '../../../brand/theme';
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
  const scheme = useComputedColorScheme('light');
  const [typed, setTyped] = useState<string | null>(null);
  const code = isCustomColor(value)
    ? value
    : categoryHex(value, scheme).toUpperCase();
  const shown = typed ?? code;

  return (
    <>
      <ChoiceGroup
        compact
        legend={CATEGORY_TEXTS.color}
        options={PALETTE_OPTIONS}
        value={value}
        onChange={(color) => {
          setTyped(null);
          onChange(color as CategoryColor);
        }}
      />
      <ColorInput
        label={CATEGORY_TEXTS.customColor}
        placeholder={CATEGORY_TEXTS.colorPlaceholder}
        size="md"
        format="hex"
        value={shown}
        onChange={(text) => {
          if (text.toUpperCase() === shown.toUpperCase()) return;
          if (text.toUpperCase() === code.toUpperCase()) return setTyped(null);
          setTyped(text);
          const color = customColorOf(text);
          if (color) onChange(color);
        }}
      />
    </>
  );
}
