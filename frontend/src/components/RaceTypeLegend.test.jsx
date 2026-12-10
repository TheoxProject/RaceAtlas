/**
 * Component tests for the filtered RaceTypeLegend popover.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RaceTypeLegend } from './RaceTypeLegend.jsx';

afterEach(cleanup);

describe('RaceTypeLegend', () => {
  it('shows all race types when no filter is active and filters when types/disciplines are chosen', () => {
    const { container, rerender } = render(
      <RaceTypeLegend filters={{ disciplines: [], types: [] }} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Légende' }));
    expect(screen.getByRole('dialog', { name: 'Légende des types de course' })).toBeTruthy();
    expect(screen.getByText('Descente')).toBeTruthy();
    expect(screen.getByText('Contre-la-montre')).toBeTruthy();
    expect(screen.getByText('Plusieurs types (même discipline)')).toBeTruthy();
    expect(screen.getByText('Plusieurs disciplines')).toBeTruthy();
    expect(container.querySelector('.is-mixed')).toBeNull();

    rerender(<RaceTypeLegend filters={{ disciplines: ['mtb'], types: ['xco'] }} />);
    expect(screen.getByText('Cross-country')).toBeTruthy();
    expect(screen.queryByText('Contre-la-montre')).toBeNull();
    expect(screen.queryByText('Descente')).toBeNull();
    expect(screen.getByText('Plusieurs disciplines')).toBeTruthy();
  });
});
