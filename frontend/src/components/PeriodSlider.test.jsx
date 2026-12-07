/**
 * Component tests for the floating top PeriodSlider granularity, range drag, and steppers.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PeriodSlider } from './PeriodSlider.jsx';

afterEach(cleanup);

describe('PeriodSlider', () => {
  it('switches granularity, steps backward/forward, and updates month via slider', () => {
    let current = { year: 2026, month: 5, day: 10, isoYear: 2026, week: 19, mode: 'year' };
    const setPeriod = vi.fn(updater => {
      current = typeof updater === 'function' ? updater(current) : updater;
    });

    const { rerender } = render(<PeriodSlider period={current} setPeriod={setPeriod} />);
    expect(screen.getByText('Année 2026')).toBeTruthy();

    const slider = screen.getByRole('slider', { name: 'Sélecteur de période' });
    fireEvent.change(slider, { target: { value: '7' } });
    expect(current).toMatchObject({ mode: 'month', year: 2026, month: 7 });

    rerender(<PeriodSlider period={current} setPeriod={setPeriod} />);
    expect(screen.getByText('Juillet 2026')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Période suivante' }));
    expect(current).toMatchObject({ mode: 'month', year: 2026, month: 8 });

    fireEvent.click(screen.getByRole('button', { name: 'Sem.' }));
    expect(current.mode).toBe('week');

    rerender(<PeriodSlider period={current} setPeriod={setPeriod} />);
    fireEvent.click(screen.getByRole('button', { name: 'Période précédente' }));
    expect(current.week).toBe(32);
  });
});
