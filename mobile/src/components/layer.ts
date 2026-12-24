import {
  type ComponentRef,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
} from 'react';
import type { View } from 'react-native';

export type ViewRef = ComponentRef<typeof View>;

export interface Layer {
  node: ReactNode;
  onDismiss: () => void;
}

export interface LayerHost {
  room: RefObject<ViewRef | null>;
  show: (layer: Layer | null) => void;
}

export const LayerContext = createContext<LayerHost | null>(null);

export function useLayerHost(): LayerHost {
  const host = useContext(LayerContext);
  if (!host) throw new Error('Select needs a Sheet around it');
  return host;
}
