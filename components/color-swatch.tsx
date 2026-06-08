interface ColorSwatchProps {
  hex?: string | null;
  label: string;
  className?: string;
  showCode?: boolean;
}

function normalizeHex(hex?: string | null): string {
  const value = String(hex || '').trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) {
    return value;
  }
  return '#cbd5e1';
}

export function ColorSwatch({ hex, label, className = '', showCode = false }: ColorSwatchProps) {
  const normalizedHex = normalizeHex(hex);

  return (
    <span
      className={`color-swatch ${className}`.trim()}
      aria-label={`${label}: ${normalizedHex}`}
      title={`${label}: ${normalizedHex}`}
      style={{ '--swatch-color': normalizedHex } as CSSProperties}
    >
      <span className="color-swatch-chip" aria-hidden="true" />
      {showCode ? <span className="color-swatch-code">{normalizedHex}</span> : null}
    </span>
  );
}
import type { CSSProperties } from 'react';
