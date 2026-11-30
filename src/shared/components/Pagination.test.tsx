import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination } from './Pagination';

const baseProps = {
  pageNumber: 1,
  pageSize: 10,
  totalCount: 42,
  totalPages: 5,
  onPageChange: vi.fn(),
  onPageSizeChange: vi.fn(),
};

describe('Pagination', () => {
  it('disables every control while a page request is loading', async () => {
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    render(
      <Pagination {...baseProps} isLoading onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />
    );

    expect(screen.getByRole('button', { name: /Go to previous page/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Go to next page/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Page 2' })).toBeDisabled();
    expect(screen.getByLabelText(/Records per page/i)).toBeDisabled();
  });

  it('ignores navigation clicks while loading', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination {...baseProps} isLoading onPageChange={onPageChange} />);

    await user.click(screen.getByRole('button', { name: /Go to next page/i }));
    await user.click(screen.getByRole('button', { name: 'Page 3' }));

    expect(onPageChange).not.toHaveBeenCalled();
  });

  it('navigates and changes page size once loading completes', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    render(
      <Pagination
        {...baseProps}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    );

    await user.click(screen.getByRole('button', { name: /Go to next page/i }));
    await user.click(screen.getByRole('button', { name: 'Page 4' }));
    await user.selectOptions(screen.getByLabelText(/Records per page/i), '25');

    expect(onPageChange).toHaveBeenNthCalledWith(1, 2);
    expect(onPageChange).toHaveBeenNthCalledWith(2, 4);
    expect(onPageSizeChange).toHaveBeenCalledWith(25);
  });

  it('never navigates beyond the last available page', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(
      <Pagination {...baseProps} pageNumber={5} onPageChange={onPageChange} />
    );

    expect(screen.getByRole('button', { name: /Go to next page/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Go to previous page/i }));
    expect(onPageChange).toHaveBeenCalledWith(4);
  });
});
