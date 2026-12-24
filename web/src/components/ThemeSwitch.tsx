import { useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import {
  IconDeviceDesktop,
  IconMoon,
  IconSun,
  type Icon,
} from '@tabler/icons-react';
import type { CSSProperties } from 'react';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { ICON_SIZE } from '../theme';
import './theme-switch.css';

const SCHEMES: { value: MantineColorScheme; label: string; icon: Icon }[] = [
  { value: 'light', label: SCREEN_TEXTS.themeLight, icon: IconSun },
  { value: 'dark', label: SCREEN_TEXTS.themeDark, icon: IconMoon },
  { value: 'auto', label: SCREEN_TEXTS.themeSystem, icon: IconDeviceDesktop },
];
const ICON_STROKE = 1.6;

export function ThemeSwitch() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const index = SCHEMES.findIndex(({ value }) => value === colorScheme);

  return (
    <div
      role="radiogroup"
      aria-label={SCREEN_TEXTS.theme}
      className="dunari-theme-switch"
      style={{ '--switch-index': index } as CSSProperties}
    >
      {SCHEMES.map(({ value, label, icon: SchemeIcon }) => (
        <label key={value} title={label}>
          <input
            type="radio"
            name="tema"
            aria-label={label}
            checked={colorScheme === value}
            onChange={() => setColorScheme(value)}
          />
          <SchemeIcon aria-hidden size={ICON_SIZE.md} stroke={ICON_STROKE} />
        </label>
      ))}
    </div>
  );
}
