import type { ViewRef } from './layer';

export interface RowPlace {
  top: number;
  height: number;
}

export type RowPlaces = Map<string, RowPlace>;

export const placeOf = (row: ViewRef): RowPlace => ({
  top: row.offsetTop,
  height: row.offsetHeight,
});
