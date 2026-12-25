import { useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import { IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { Segmented, type SegmentedOption } from './Segmented';

const SCHEMES: SegmentedOption<MantineColorScheme>[] = [
  { value: 'light', label: SCREEN_TEXTS.themeLight, icon: IconSun },
  { value: 'dark', label: SCREEN_TEXTS.themeDark, icon: IconMoon },
  { value: 'auto', label: SCREEN_TEXTS.themeSystem, icon: IconDeviceDesktop },
];

export function ThemeSwitch() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <Segmented
      label={SCREEN_TEXTS.theme}
      options={SCHEMES}
      value={colorScheme}
      onChange={setColorScheme}
    />
  );
}
