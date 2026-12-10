/**
 * React wrapper rendering an inline Lucide SVG icon for a race type.
 */
import { createElement } from 'react';
import { ICON_NODES } from '../utils/icons.js';

export function RaceTypeIcon({ name, size = 16, className = '' }) {
  const nodes = ICON_NODES[name] || ICON_NODES.layers;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className || undefined}
    >
      {nodes.map(([tag, attrs], index) => createElement(tag, { key: index, ...attrs }))}
    </svg>
  );
}
