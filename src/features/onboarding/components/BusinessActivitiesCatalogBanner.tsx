import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../../../shared/components/Button';
import { resolveErrorMessage } from '../../../shared/forms';

export interface BusinessActivitiesCatalogBannerProps {
  isCatalogLoading: boolean;
  catalogError: unknown;
  isCatalogFetching: boolean;
  catalogEmpty: boolean;
  onRetry: () => void;
}

/** Loading / error / empty feedback for the master business catalog query. */
export function BusinessActivitiesCatalogBanner({
  isCatalogLoading,
  catalogError,
  isCatalogFetching,
  catalogEmpty,
  onRetry,
}: BusinessActivitiesCatalogBannerProps) {
  return (
    <>
      {isCatalogLoading && (
        <div className="catalog-status-banner catalog-status-banner--info" role="status">
          <span>Loading approved master business activity &amp; commodity catalog…</span>
        </div>
      )}

      {Boolean(catalogError) && (
        <div className="catalog-status-banner catalog-status-banner--error" role="alert">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {resolveErrorMessage(
                catalogError,
                'Could not load the master business catalog. Please retry.'
              )}
            </span>
          </div>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onRetry}
            disabled={isCatalogFetching}
            className="shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
            Retry
          </Button>
        </div>
      )}

      {catalogEmpty && (
        <div className="catalog-status-banner catalog-status-banner--info">
          <span>No active master catalog items are currently available. Please contact TSF Admin.</span>
        </div>
      )}
    </>
  );
}
