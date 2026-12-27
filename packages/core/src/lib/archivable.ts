import { plainText } from './text';

export interface Archivable {
  id: string;
  position: number;
  archived: boolean;
  deleted: boolean;
}

export const listed = <T extends Archivable>(rows: T[]): T[] =>
  rows.filter((row) => !row.deleted).sort((a, b) => a.position - b.position);

export const activeOf = <T extends Archivable>(rows: T[]): T[] =>
  listed(rows).filter((row) => !row.archived);

export const archivedOf = <T extends Archivable>(rows: T[]): T[] =>
  listed(rows).filter((row) => row.archived);

export const offered = <T extends Archivable>(
  rows: T[],
  selectedId: string | null,
): T[] => listed(rows).filter((row) => !row.archived || row.id === selectedId);

export const nameTaken = <T extends Archivable & { name: string }>(
  rows: T[],
  name: string,
  ownId: string | undefined,
): boolean =>
  activeOf(rows).some(
    (other) => other.id !== ownId && plainText(other.name) === plainText(name),
  );
