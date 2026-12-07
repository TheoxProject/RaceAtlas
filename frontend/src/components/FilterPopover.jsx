/**
 * Reusable floating popover anchored under a toolbar filter pill.
 */
import { useId, useRef } from 'react';
import { useClickOutside } from '../hooks/useClickOutside.js';

export function FilterPopover({
  label,
  badge = null,
  active = false,
  isOpen,
  onToggle,
  onClose,
  title,
  children,
}) {
  const anchorRef = useRef(null);
  const panelId = useId();

  useClickOutside(anchorRef, isOpen, onClose);

  return (
    <div className="filter-popover-anchor" ref={anchorRef}>
      <button
        type="button"
        className={`filter-pill ${active ? 'is-active' : ''}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span>{label}</span>
        {badge !== null && badge !== undefined && (
          <span className="filter-pill-badge">{badge}</span>
        )}
      </button>

      {isOpen && (
        <div id={panelId} className="filter-popover" role="dialog" aria-label={title}>
          <div className="popover-header">
            <h3>{title}</h3>
            <button
              type="button"
              className="text-button"
              aria-label={`Fermer ${title}`}
              onClick={onClose}
            >
              ✕
            </button>
          </div>
          {children}
        </div>
      )}
    </div>
  );
}
