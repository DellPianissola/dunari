function channel(value: number): number {
  const unit = value / 255;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((value >> 16) & 255) +
    0.7152 * channel((value >> 8) & 255) +
    0.0722 * channel(value & 255)
  );
}

export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

export function mixed(
  foreground: string,
  background: string,
  share: number,
): string {
  const front = parseInt(foreground.slice(1), 16);
  const back = parseInt(background.slice(1), 16);
  const channels = [16, 8, 0].map((shift) =>
    Math.round(
      ((front >> shift) & 255) * share + ((back >> shift) & 255) * (1 - share),
    ),
  );
  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}
