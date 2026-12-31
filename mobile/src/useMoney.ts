import { use } from 'react';
import { useMoney as useCoreMoney } from '@dunari/core/sync/hiddenValues';
import type { Money } from '@dunari/core/lib/money';
import { Offstage } from './motion';

export const useMoney = (): Money => useCoreMoney(use(Offstage));
