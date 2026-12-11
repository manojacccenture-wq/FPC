import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Printer } from 'lucide-react';
import { Alert, Button } from '../../../../../shared/components';
import { useGetStoreByIdQuery } from '../../../../../features/stores/api/storesApi';
import { StoreAcknowledgementDocument } from '../../../../../features/stores/components/StoreAcknowledgementDocument';
import { StoreDetailsCards } from '../../../../../features/stores/components/StoreDetailsCards';
import { formatStoreTypeLabel } from '../../../../../features/stores/constants/storeOptions';

interface StoreDetailsPageProps {
  readOnly?: boolean;
  basePath?: string;
}

const formatRegisteredTimestamp = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const StoreDetailsPage: React.FC<StoreDetailsPageProps> = ({
  readOnly = false,
  basePath = '/fpc/stores',
}) => {
  const navigate = useNavigate();
  const { storeId } = useParams<{ storeId: string }>();
  const [searchParams] = useSearchParams();
  const isNewlyCreated = searchParams.get('created') === '1';

  const { data: store, isLoading, isError } = useGetStoreByIdQuery(storeId!, {
    skip: !storeId,
  });

  if (isLoading) {
    return <div className="p-8 text-sm text-slate-500">Loading store details...</div>;
  }

  if (isError || !store) {
    return (
      <div className="space-y-4">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => navigate(basePath)}
          className="gap-1.5 rounded-full"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Store Management
        </Button>
        <Alert tone="danger" title="Store not found">
          The requested store could not be loaded or you do not have access to it.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-6xl">
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => navigate(basePath)}
          className="gap-1.5 rounded-full"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Store Management
        </Button>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {store.storeName}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {store.storeCode} • {formatStoreTypeLabel(store.storeType)} • {store.district},{' '}
              {store.state}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {!readOnly && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate(`${basePath}/${store.id}/edit`)}
                className="gap-2"
              >
                <Pencil className="w-4 h-4" />
                Edit Store
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={() => window.print()}
              className="gap-2"
            >
              <Printer className="w-4 h-4" />
              Print / Save Acknowledgement
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-5 py-3.5">
        <p className="text-sm font-semibold text-emerald-900">
          {isNewlyCreated ? 'Store registered successfully' : 'Store registration record'}
        </p>
        <p className="mt-0.5 text-xs text-emerald-800">
          {store.status} • Registered on {formatRegisteredTimestamp(store.createdAtUtc)} • All
          details saved
        </p>
      </div>

      <StoreDetailsCards store={store} />

      <StoreAcknowledgementDocument store={store} />
    </div>
  );
};

export default StoreDetailsPage;
