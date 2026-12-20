import { useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import {
  IconDeviceDesktop,
  IconMoon,
  IconSun,
  type Icon,
} from '@tabler/icons-react';
import { ICON_SIZE } from '../theme';
import './theme-switch.css';

const SCHEMES: { value: MantineColorScheme; label: string; icon: Icon }[] = [
  { value: 'light', label: 'Claro', icon: IconSun },
  { value: 'dark', label: 'Escuro', icon: IconMoon },
  { value: 'auto', label: 'Sistema', icon: IconDeviceDesktop },
];

export function ThemeSwitch() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  return (
    <div role="radiogroup" aria-label="Tema" className="dunari-theme-switch">
      {SCHEMES.map(({ value, label, icon: SchemeIcon }) => (
        <label key={value} title={label}>
          <input
            type="radio"
            name="tema"
            aria-label={label}
            checked={colorScheme === value}
            onChange={() => setColorScheme(value)}
          />
          <SchemeIcon aria-hidden size={ICON_SIZE.md} stroke={1.6} />
        </label>
      ))}
    </div>
  );
}
