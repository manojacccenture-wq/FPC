import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../Button';

export interface RepeatableRecordListProps<TItem> {
  items: readonly TItem[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  renderItem: (item: TItem, index: number) => React.ReactNode;
  getKey?: (item: TItem, index: number) => string;
  itemLabel?: string;
  addLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  minItems?: number;
  maxItems?: number;
  readOnly?: boolean;
  className?: string;
}

/**
 * Reusable container for dynamic repeatable sections (crop rows, irrigation sources,
 * livestock counts, farm equipment, licenses, etc.) with add/remove guards and empty state.
 */
export function RepeatableRecordList<TItem>({
  items,
  onAdd,
  onRemove,
  renderItem,
  getKey,
  itemLabel = 'Record',
  addLabel = 'Add record',
  emptyTitle = 'No entries added yet',
  emptyDescription,
  minItems = 0,
  maxItems,
  readOnly = false,
  className,
}: RepeatableRecordListProps<TItem>): React.ReactElement {
  const canAdd = !readOnly && (maxItems === undefined || items.length < maxItems);
  const canRemove = !readOnly && items.length > minItems;

  return (
    <div className={cn('space-y-3', className)}>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50/60 p-5 text-center space-y-2">
          <p className="text-sm font-medium text-primary">{emptyTitle}</p>
          {emptyDescription && <p className="text-xs text-secondary">{emptyDescription}</p>}
          {canAdd && (
            <div className="pt-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onAdd}
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
              >
                {addLabel}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {items.map((item, index) => {
              const rowKey = getKey ? getKey(item, index) : String(index);
              return (
                <div
                  key={rowKey}
                  className="rounded-xl border border-neutral-200/80 bg-neutral-50/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-secondary">
                      {itemLabel} #{index + 1}
                    </span>
                    {!readOnly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={!canRemove}
                        onClick={() => onRemove(index)}
                        aria-label={`Remove ${itemLabel} ${index + 1}`}
                        className="text-danger hover:text-danger hover:bg-danger-soft/40 h-auto px-2 py-1"
                        leadingIcon={<Trash2 className="w-3.5 h-3.5" />}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  {renderItem(item, index)}
                </div>
              );
            })}
          </div>

          {!readOnly && (
            <div className="flex items-center justify-between pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAdd}
                disabled={!canAdd}
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
              >
                {addLabel}
              </Button>
              {maxItems !== undefined && (
                <span className="text-xs text-secondary">
                  {items.length} / {maxItems} added
                </span>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
