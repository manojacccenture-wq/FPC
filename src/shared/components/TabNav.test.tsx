import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TabNav } from './TabNav';

describe('TabNav', () => {
  it('renders pills variant by default and triggers onChange for enabled tabs', () => {
    const onChange = vi.fn();
    render(
      <TabNav
        ariaLabel="Sample tabs"
        activeKey="first"
        onChange={onChange}
        items={[
          { key: 'first', label: 'First' },
          { key: 'second', label: 'Second' },
          { key: 'disabled', label: 'Disabled', disabled: true },
        ]}
      />
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
    expect(tabs[2]).toBeDisabled();

    fireEvent.click(tabs[1]);
    expect(onChange).toHaveBeenCalledWith('second');
  });

  it('supports catalogue, inventory, and godown-detail variants', () => {
    const { rerender } = render(
      <TabNav
        variant="catalogue"
        ariaLabel="Catalogue workspaces"
        dataTour="cat-tabs"
        activeKey="a"
        onChange={() => {}}
        items={[{ key: 'a', label: 'Catalogue' }, { key: 'b', label: 'Orders' }]}
      />
    );
    expect(screen.getByRole('tablist')).toHaveClass('sp-catalogue-tabs');
    expect(screen.getByRole('tab', { name: 'Catalogue' })).toHaveClass('sp-catalogue-tab--active');

    rerender(
      <TabNav
        variant="inventory"
        ariaLabel="Inventory workspaces"
        activeKey="a"
        onChange={() => {}}
        items={[{ key: 'a', label: 'Overview' }, { key: 'b', label: 'Stock' }]}
      />
    );
    expect(screen.getByRole('tablist')).toHaveClass('inventory-tabs');
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveClass('is-active');

    rerender(
      <TabNav
        variant="godown-detail"
        ariaLabel="Godown sections"
        activeKey="a"
        onChange={() => {}}
        items={[{ key: 'a', label: 'Summary' }, { key: 'b', label: 'History' }]}
      />
    );
    expect(screen.getByRole('tablist')).toHaveClass('inventory-godown-detail-tabs');
    expect(screen.getByRole('tab', { name: 'Summary' })).toHaveClass('is-active');
  });
});
