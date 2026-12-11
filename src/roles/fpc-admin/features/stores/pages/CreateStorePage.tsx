import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert, Button } from '../../../../../shared/components';
import {
  useCreateStoreMutation,
  useGetNextStoreCodeQuery,
  useGetStoreByIdQuery,
  useUpdateStoreMutation,
} from '../../../../../features/stores/api/storesApi';
import { StoreForm } from '../../../../../features/stores/components/StoreForm';
import type { CreateStoreRequest } from '../../../../../features/stores/types/store.types';

export const CreateStorePage: React.FC = () => {
  const navigate = useNavigate();
  const { storeId } = useParams<{ storeId?: string }>();
  const isEditMode = Boolean(storeId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: existingStore, isLoading: isLoadingStore } = useGetStoreByIdQuery(storeId!, {
    skip: !isEditMode,
  });
  const { data: nextCode } = useGetNextStoreCodeQuery(undefined, {
    skip: isEditMode,
  });

  const [createStore, { isLoading: isCreating }] = useCreateStoreMutation();
  const [updateStore, { isLoading: isUpdating }] = useUpdateStoreMutation();

  const handleSubmit = async (payload: CreateStoreRequest) => {
    setSubmitError(null);
    try {
      if (isEditMode && storeId) {
        await updateStore({ id: storeId, data: payload }).unwrap();
        navigate(`/fpc/stores/${storeId}`);
      } else {
        const created = await createStore(payload).unwrap();
        navigate(`/fpc/stores/${created.id}?created=1`);
      }
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      setSubmitError(apiErr?.data?.message || 'Unable to save store details. Please check your inputs.');
    }
  };

  if (isEditMode && isLoadingStore) {
    return (
      <div className="p-8 text-sm text-slate-500">Loading store details...</div>
    );
  }

  return (
    <div className="space-y-5 max-w-6xl">
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => navigate('/fpc/stores')}
          className="gap-1.5 rounded-full"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Store Management
        </Button>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          {isEditMode ? 'Edit Store' : 'Create New Store'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isEditMode
            ? 'Update store registration and operational details.'
            : 'Register a store and assign its operational details.'}
        </p>
      </div>

      {submitError && (
        <Alert tone="danger" title="Could not save store">
          {submitError}
        </Alert>
      )}

      <StoreForm
        mode={isEditMode ? 'edit' : 'create'}
        initialData={existingStore}
        suggestedCode={nextCode}
        isSubmitting={isCreating || isUpdating}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEditMode && storeId ? `/fpc/stores/${storeId}` : '/fpc/stores')}
      />
    </div>
  );
};

export default CreateStorePage;
