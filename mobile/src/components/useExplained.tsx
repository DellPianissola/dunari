import { useState } from 'react';
import { useSettle } from '../motion';
import { InfoButton } from './InfoButton';

export function useExplained(about: string) {
  const [open, setOpen] = useState(false);
  const settle = useSettle();
  const toggle = () => {
    settle();
    setOpen(!open);
  };
  return {
    open,
    button: <InfoButton about={about} open={open} onPress={toggle} />,
  };
}
