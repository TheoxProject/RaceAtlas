/**
 * Component tests for the floating filter toolbar and popover interactions.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FloatingToolbar } from './FloatingToolbar.jsx';
import { initialFilters } from '../hooks/useCatalog.js';

afterEach(cleanup);

describe('FloatingToolbar', () => {
  it('opens filter popovers on pill click and resets custom filters', () => {
    const setFilters = vi.fn();
    const onReset = vi.fn();

    render(
      <FloatingToolbar
        period={{ mode: 'year', year: 2026, month: 12, day: 1, isoYear: 2026, week: 49 }}
        setPeriod={vi.fn()}
        filters={{ ...initialFilters(), disciplines: ['road'] }}
        setFilters={setFilters}
        options={{
          categories: [{ code: 'elite', label: 'Élite' }],
        }}
        optionsError={false}
        retryOptions={vi.fn()}
        chooseCenter={false}
        setChooseCenter={vi.fn()}
        view="map"
        onSwitchView={vi.fn()}
        status="ready"
        total={12}
        hasCustomFilters={true}
        onReset={onReset}
      />,
    );

    expect(screen.getByText(/12/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Disciplines/i }));
    expect(screen.getByRole('dialog', { name: 'Disciplines et types' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
