/**
 * Component tests for the bottom-right MapTypeSwitcher relief and basemap selector.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MapTypeSwitcher } from './MapTypeSwitcher.jsx';

afterEach(cleanup);

describe('MapTypeSwitcher', () => {
  it('opens popover, toggles relief mode, and selects basemaps', () => {
    const setMode = vi.fn();
    const setBasemap = vi.fn();

    const { rerender } = render(
      <MapTypeSwitcher
        mode="altitude"
        setMode={setMode}
        terrainFailed={false}
        basemap="liberty"
        setBasemap={setBasemap}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Type de carte' });
    expect(trigger.textContent).toContain('Classique · 2,5D');

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Type de carte et relief' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Summit 3D/i }));
    expect(setMode).toHaveBeenCalledWith('summit');

    fireEvent.click(screen.getByRole('button', { name: 'Satellite IGN' }));
    expect(setBasemap).toHaveBeenCalledWith('satellite');

    rerender(
      <MapTypeSwitcher
        mode="altitude"
        setMode={setMode}
        terrainFailed={true}
        basemap="satellite"
        setBasemap={setBasemap}
      />,
    );
    expect(trigger.textContent).toContain('Satellite IGN · 2,5D');
    expect(screen.getByRole('button', { name: /Summit 3D/i }).disabled).toBe(true);
  });
});
