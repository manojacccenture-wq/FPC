import { Eye, Trash2 } from 'lucide-react';
import {
  Button,
  RowActionsMenu,
  type RowActionItem,
  type TableColumn,
} from '../../../../../shared/components';
import { formatDateTimeLocal } from '../../../../../shared/utils/date';
import type { FpcRecord } from '../utils/onboardFpcRecords';
import { FpcStatusBadge } from './FpcStatusBadge';

/**
 * Exact destructive action styling carried over from the legacy table markup.
 * These two colors are intentional brand values that are not part of the token
 * palette, so they are kept verbatim to preserve the existing appearance.
 */
const DESTRUCTIVE_ACTION_CLASSES =
  'h-7 px-3.5 py-0 rounded-full text-xs font-semibold bg-[#8B2323] hover:bg-[#721C1C] min-w-0 shadow-2xs';

export interface OnboardFpcColumnHandlers {
  onViewDetails: (record: FpcRecord) => void;
  onRevokeOrDelete: (record: FpcRecord) => void;
  onRequestDeleteFpc: (record: FpcRecord) => void;
}

export function buildFpcRowActions(
  record: FpcRecord,
  handlers: OnboardFpcColumnHandlers
): RowActionItem[] {
  const actions: RowActionItem[] = [
    {
      id: 'view',
      label: 'View Details',
      icon: <Eye className="w-3.5 h-3.5" />,
      onClick: () => handlers.onViewDetails(record),
    },
  ];

  if (record.recordType === 'fpc') {
    actions.push({
      id: 'delete-fpc',
      label: 'Delete FPC',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      tone: 'danger',
      onClick: () => handlers.onRequestDeleteFpc(record),
    });
  } else if (record.recordType === 'invitation') {
    actions.push({
      id: 'revoke-invitation',
      label: 'Revoke Invitation',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      tone: 'danger',
      onClick: () => {
        void handlers.onRevokeOrDelete(record);
      },
    });
  }

  return actions;
}

export function buildOnboardFpcColumns(
  handlers: OnboardFpcColumnHandlers
): TableColumn<FpcRecord>[] {
  return [
    {
      id: 'id',
      header: 'ID',
      widthClassName: 'w-[130px]',
      tone: 'medium',
      cell: (item) => item.id,
    },
    {
      id: 'name',
      header: 'Name',
      widthClassName: 'min-w-[260px]',
      tone: 'strong',
      cell: (item) => item.name,
    },
    {
      id: 'location',
      header: 'Location',
      widthClassName: 'min-w-[190px]',
      tone: 'secondary',
      cell: (item) => item.location || '—',
    },
    {
      id: 'farmers',
      header: 'Farmers',
      widthClassName: 'w-[100px]',
      cell: (item) => item.farmers,
    },
    {
      id: 'shareholders',
      header: 'Shareholders',
      widthClassName: 'w-[110px]',
      tone: 'secondary',
      cell: (item) => item.shareholders,
    },
    {
      id: 'createdAt',
      header: 'Created At',
      widthClassName: 'w-[170px]',
      tone: 'secondary',
      cell: (item) => formatDateTimeLocal(item.createdAtUtc),
    },
    {
      id: 'status',
      header: 'Status',
      widthClassName: 'min-w-[220px]',
      cell: (item) => (
        <FpcStatusBadge
          status={item.status}
          label={item.statusLabel}
          variant={item.badgeVariant}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      widthClassName: 'w-[160px]',
      align: 'center',
      cell: (item) => (
        <div className="flex items-center justify-center table-actions-gap">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              handlers.onViewDetails(item);
            }}
            className="p-0 h-auto text-xs text-brand hover:underline hover:bg-transparent min-w-0"
          >
            Edit
          </Button>
          {item.recordType === 'invitation' && (
            <Button
              variant="destructive"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                void handlers.onRevokeOrDelete(item);
              }}
              className={DESTRUCTIVE_ACTION_CLASSES}
            >
              Revoke
            </Button>
          )}
          <RowActionsMenu
            items={buildFpcRowActions(item, handlers)}
            ariaLabel={`More options for ${item.name}`}
          />
        </div>
      ),
    },
  ];
}
