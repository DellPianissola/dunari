import type { KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';

const COLUMNS = [
  'side',
  'name',
  'amount',
  'category',
  'day',
  'kind',
  'parcels',
  'paid',
  'who',
  'remove',
] as const;
export type Column = (typeof COLUMNS)[number];

const ENTER_GOES_TO: Partial<Record<Column, Column>> = {
  name: 'amount',
  amount: 'category',
  kind: 'parcels',
};

export interface Grid {
  form: HTMLFormElement;
  rowCount: number;
  full: boolean;
  leavesGrid: string;
  isBlank(row: number): boolean;
  add(column: Column): void;
}

const cellAt = (form: HTMLElement, row: number, column: Column) =>
  form.querySelector<HTMLElement>(
    `[data-cell="${row}:${column}"]:not(:disabled)`,
  );

function beside(
  form: HTMLElement,
  row: number,
  column: Column,
  step: 1 | -1,
): Column | null {
  const last = step === 1 ? COLUMNS.length : -1;
  for (let at = COLUMNS.indexOf(column) + step; at !== last; at += step) {
    if (cellAt(form, row, COLUMNS[at])) return COLUMNS[at];
  }
  return null;
}

export function enterCell(form: HTMLElement, row: number, column: Column) {
  const landing = cellAt(form, row, column)
    ? column
    : beside(form, row, column, -1);
  const cell = landing && cellAt(form, row, landing);
  if (!cell) return;
  cell.focus();
  if (cell instanceof HTMLInputElement) cell.select();
}

const isOpenList = (cell: HTMLElement) => cell.hasAttribute('data-expanded');

function takeHighlighted(cell: HTMLElement, leavesGrid: string): boolean {
  const list = isOpenList(cell) && cell.getAttribute('aria-controls');
  const option =
    list &&
    document
      .getElementById(list)
      ?.querySelector<HTMLElement>('[data-combobox-selected]');
  if (!option) return false;
  flushSync(() => option.click());
  return option.querySelector(`[${leavesGrid}]`) !== null;
}

function leavesText(cell: HTMLElement, step: 1 | -1): boolean {
  if (!(cell instanceof HTMLInputElement)) return true;
  const { selectionStart, selectionEnd, value } = cell;
  if (selectionStart === 0 && selectionEnd === value.length) return true;
  const edge = step === 1 ? value.length : 0;
  return selectionStart === edge && selectionEnd === edge;
}

type Stop = 'add' | 'cancel' | 'launch' | 'leave' | 'stay';

const STOPS: Record<Stop, Partial<Record<string, Stop[]>>> = {
  add: { ArrowDown: ['launch', 'cancel', 'stay'] },
  cancel: { ArrowUp: ['add'], ArrowRight: ['launch'] },
  launch: { ArrowUp: ['add'], ArrowLeft: ['cancel'] },
  leave: { ArrowUp: ['add'], ArrowRight: ['stay'] },
  stay: { ArrowUp: ['add'], ArrowLeft: ['leave'] },
};

function stopAt(form: HTMLElement, stops: Stop[] = []): HTMLElement | null {
  for (const stop of stops) {
    const button = form.querySelector<HTMLElement>(
      `[data-stop="${stop}"]:not(:disabled)`,
    );
    if (button) return button;
  }
  return null;
}

function moveFromStop(event: KeyboardEvent, stop: Stop, grid: Grid) {
  if (!event.key.startsWith('Arrow')) return;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  const next = stopAt(grid.form, STOPS[stop][event.key]);
  if (next) next.focus();
  else if (event.key === 'ArrowUp') {
    enterCell(grid.form, grid.rowCount - 1, 'name');
  }
}

export function moveOnKey(event: KeyboardEvent, grid: Grid) {
  const cell = event.target as HTMLElement;
  const stop = cell.dataset.stop;
  if (stop) return moveFromStop(event, stop as Stop, grid);
  const place = cell.dataset.cell;
  if (!place || event.nativeEvent.isComposing) return;
  const { form, rowCount } = grid;
  const [line, name] = place.split(':');
  const row = Number(line);
  const column = name as Column;
  const last = row === rowCount - 1;
  const modified = event.ctrlKey || event.metaKey || event.altKey;

  const claim = () => {
    event.preventDefault();
    event.stopPropagation();
  };

  function advance() {
    const next = ENTER_GOES_TO[column];
    const done = last && rowCount > 1 && grid.isBlank(row);
    if (!done && next && cellAt(form, row, next)) enterCell(form, row, next);
    else if (!last) enterCell(form, row + 1, 'name');
    else if (grid.full || grid.isBlank(row)) {
      stopAt(form, ['launch'])?.focus();
    } else grid.add('name');
  }

  switch (event.key) {
    case 'Enter':
      if (column === 'remove') return;
      claim();
      if (event.repeat) return;
      if (takeHighlighted(cell, grid.leavesGrid)) return;
      if (event.ctrlKey || event.metaKey) form.requestSubmit();
      else advance();
      return;
    case 'Tab': {
      if (modified) return;
      if (takeHighlighted(cell, grid.leavesGrid)) return claim();
      const next = beside(form, row, column, 1);
      const ends = next === null || next === 'remove';
      if (event.shiftKey || !ends || !last) return;
      if (grid.full || grid.isBlank(row)) return;
      claim();
      grid.add('name');
      return;
    }
    case 'ArrowUp':
    case 'ArrowDown': {
      if (modified || event.shiftKey || isOpenList(cell)) return;
      claim();
      const target = row + (event.key === 'ArrowDown' ? 1 : -1);
      if (target < 0) return;
      if (target < rowCount) enterCell(form, target, column);
      else if (!grid.full && !grid.isBlank(row)) grid.add(column);
      else stopAt(form, ['add', 'launch', 'cancel', 'stay'])?.focus();
      return;
    }
    case 'ArrowLeft':
    case 'ArrowRight': {
      const step = event.key === 'ArrowRight' ? 1 : -1;
      if (modified || event.shiftKey || !leavesText(cell, step)) return;
      const next = beside(form, row, column, step);
      if (!next) return;
      claim();
      if (takeHighlighted(cell, grid.leavesGrid)) return;
      enterCell(form, row, next);
    }
  }
}
