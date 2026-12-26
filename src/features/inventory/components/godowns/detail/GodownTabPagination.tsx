import React from 'react';
import { Button } from '../../../../../shared/components';

interface GodownTabPaginationProps {
  pageNumber?: number;
  totalPages?: number;
  hasPreviousPage?: boolean;
  hasNextPage?: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

export const GodownTabPagination: React.FC<GodownTabPaginationProps> = ({
  pageNumber,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPrevious,
  onNext,
}) => {
  if ((totalPages ?? 1) <= 1) return null;

  return (
    <div className="inventory-godown-pagination">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hasPreviousPage}
        onClick={onPrevious}
      >
        Previous
      </Button>
      <span>
        Page {pageNumber ?? 1} of {totalPages ?? 1}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hasNextPage}
        onClick={onNext}
      >
        Next
      </Button>
    </div>
  );
};
