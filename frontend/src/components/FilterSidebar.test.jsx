/**
 * Component tests for the retractable left FilterSidebar panel and collapsed pill.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilterSidebar } from './FilterSidebar.jsx';
import { initialFilters } from '../hooks/useCatalog.js';

afterEach(cleanup);

function renderSidebar(overrides = {}) {
  const props = {
    open: true,
    onToggleOpen: vi.fn(),
    filters: { ...initialFilters(), disciplines: ['road'] },
    setFilters: vi.fn(),
    options: { categories: [{ code: 'elite', label: 'Élite' }] },
    optionsError: false,
    retryOptions: vi.fn(),
    chooseCenter: false,
    setChooseCenter: vi.fn(),
    status: 'ready',
    total: 12,
    hasCustomFilters: true,
    onReset: vi.fn(),
    onRefresh: vi.fn(),
    ...overrides,
  };
  return { ...render(<FilterSidebar {...props} />), props };
}

describe('FilterSidebar', () => {
  it('renders search, default-open Disciplines, toggles accordions, refreshes and resets', () => {
    const { props } = renderSidebar();

    expect(screen.getByPlaceholderText('Course, commune ou club…')).toBeTruthy();
    expect(screen.getByLabelText('Route')).toBeTruthy();
    expect(screen.getByLabelText('Cyclosportive')).toBeTruthy();
    expect(screen.getByLabelText('Randonnée')).toBeTruthy();
    expect(screen.getByLabelText('École de cyclisme')).toBeTruthy();
    expect(screen.queryByLabelText('Élite')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Catégories/i }));
    expect(screen.getByLabelText('Élite')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Zone · AURA/i }));
    expect(screen.getByRole('button', { name: 'Départements' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Actualiser les courses' }));
    expect(props.onRefresh).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(props.onReset).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Réduire les filtres' }));
    expect(props.onToggleOpen).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: 'Voir les 12 départs' }));
    expect(props.onToggleOpen).toHaveBeenCalledWith(false);
  });

  it('renders collapsed pill with active filter count badge and expands on click', () => {
    const { props } = renderSidebar({
      open: false,
      filters: { ...initialFilters(), query: 'Thonon', disciplines: ['road', 'mtb'] },
    });

    const openBtn = screen.getByRole('button', { name: /Filtres/i });
    expect(openBtn.textContent).toContain('3');
    fireEvent.click(openBtn);
    expect(props.onToggleOpen).toHaveBeenCalledWith(true);
  });

  it('shows My Season filter toggle only when authenticated', () => {
    const onToggleSavedOnly = vi.fn();
    const { rerender } = renderSidebar({ isAuthenticated: false, onToggleSavedOnly });
    expect(screen.queryByRole('button', { name: /Ma saison uniquement/i })).toBeNull();

    rerender(
      <FilterSidebar
        open={true}
        onToggleOpen={vi.fn()}
        filters={{ ...initialFilters(), disciplines: ['road'] }}
        setFilters={vi.fn()}
        options={{ categories: [{ code: 'elite', label: 'Élite' }] }}
        optionsError={false}
        retryOptions={vi.fn()}
        chooseCenter={false}
        setChooseCenter={vi.fn()}
        status="ready"
        total={2}
        hasCustomFilters={true}
        onReset={vi.fn()}
        onRefresh={vi.fn()}
        isAuthenticated={true}
        savedOnly={false}
        onToggleSavedOnly={onToggleSavedOnly}
        savedCount={4}
      />,
    );

    const toggle = screen.getByRole('button', { name: /Ma saison uniquement/i });
    expect(toggle.textContent).toContain('4');
    fireEvent.click(toggle);
    expect(onToggleSavedOnly).toHaveBeenCalledWith(true);
  });
});
