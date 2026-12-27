export const BOX = '[role="dialog"]';

const isElement = (node: Element): node is HTMLElement =>
  node instanceof HTMLElement;

export function after(element: HTMLElement, box: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (
    let node: HTMLElement | null = element;
    node && node !== box;
    node = node.parentElement
  ) {
    for (let next = node.nextElementSibling; next;) {
      if (isElement(next)) found.push(next);
      next = next.nextElementSibling;
    }
  }
  return found;
}

export const clip = (box: HTMLElement, hidden: number) =>
  `inset(0 0 ${Math.max(0, hidden)}px 0 round ${getComputedStyle(box).borderRadius || '0px'})`;

export const lift = (pixels: number) => `translateY(${pixels}px)`;
