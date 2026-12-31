import { forwardRef, useImperativeHandle, type FormEvent } from 'react';
import { useFieldArray, useWatch } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { Card } from '../../../shared/components/Card';
import { Button } from '../../../shared/components/Button';
import { useFpcForm, applyServerErrors, FormServerError } from '../../../shared/forms';
import {
  boardOfDirectorsSchema,
  type BoardOfDirectorsFormValues,
} from '../schemas/boardOfDirectors.schema';
import type {
  FpcBoardOfDirectorsFormData,
  StepFormHandle,
  StepValidationError,
  ValidationTarget,
} from '../types';
import type { DirectorDocumentsFileMap } from '../constants/documentTypes';
import { useStepValidationTarget } from '../hooks/useStepValidationTarget';
import { emptyDirector, normalizeDirector } from './board-of-directors-form/directorFormUtils';
import { useDirectorDocuments } from './board-of-directors-form/useDirectorDocuments';
import { DirectorCard } from './board-of-directors-form/DirectorCard';

export interface FpcBoardOfDirectorsFormProps {
  initialData?: Partial<FpcBoardOfDirectorsFormData> | null;
  initialPendingFiles?: DirectorDocumentsFileMap;
  onSubmit: (
    values: BoardOfDirectorsFormValues,
    files: DirectorDocumentsFileMap
  ) => Promise<void> | void;
  onPreviousStep: () => void;
  isReadOnly?: boolean;
  onNextStep?: () => void;
  /** Present when an authenticated FPC is completing its own registration. */
  fpcId?: string;
  /** Present during token-based onboarding; enables saved-file previews. */
  invitationToken?: string;
  stepErrors?: StepValidationError[];
  validationTarget?: ValidationTarget | null;
  isSaving?: boolean;
}

export const FpcBoardOfDirectorsForm = forwardRef<
  StepFormHandle<BoardOfDirectorsFormValues, DirectorDocumentsFileMap>,
  FpcBoardOfDirectorsFormProps
>(({
  initialData,
  initialPendingFiles,
  onSubmit,
  onPreviousStep,
  isReadOnly = false,
  onNextStep,
  fpcId,
  invitationToken,
  stepErrors,
  validationTarget,
  isSaving = false,
}, ref) => {
  const defaultDirectors = isReadOnly
    ? []
    : [
        emptyDirector({
          id: 'director-1',
          directorKey: 'director-1',
          designation: 'Managing Director',
          gender: 'Female',
        }),
      ];

  const formValues: BoardOfDirectorsFormValues = {
    directors:
      initialData?.directors && initialData.directors.length > 0
        ? initialData.directors.map(normalizeDirector)
        : defaultDirectors,
  };

  // ZERO useEffect: initial values populated directly during component mount
  const {
    register,
    control,
    getValues,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useFpcForm<BoardOfDirectorsFormValues>({
    schema: boardOfDirectorsSchema,
    defaultValues: formValues,
    values: formValues,
    resetOptions: { keepDirtyValues: true },
  });

  useStepValidationTarget(4, setError, stepErrors, validationTarget);

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'directors',
  });

  const documents = useDirectorDocuments({
    initialPendingFiles,
    fpcId,
    invitationToken,
    setError,
  });

  useImperativeHandle(ref, () => ({
    getDraftValues: () => getValues(),
    getDraftFiles: () => documents.directorFiles,
  }), [getValues, documents.directorFiles]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    try {
      await onSubmit(getValues(), documents.directorFiles);
    } catch (err: unknown) {
      applyServerErrors(err, setError);
    }
  };

  const watchedDirectors = useWatch({ control, name: 'directors' });

  const handleAddDirector = () => {
    if (fields.length >= 20) return;
    append(emptyDirector({ designation: 'Director' }));
  };

  const handleRemoveDirector = (index: number, directorRowId: string, directorKey: string) => {
    documents.clearFile(documents.previewKey(directorRowId, 'photographName'));
    documents.clearFile(documents.previewKey(directorRowId, 'identityDocName'));
    documents.clearDirectorUploads(directorKey);
    remove(index);
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <FormServerError errors={errors} />

      {/* Main Card */}
      <Card
        variant="default"
        padding="none"
        className="p-6 sm:p-8 rounded-2xl border-neutral-200/80 shadow-2xs space-y-6"
      >
        {/* Header with Step 04 Badge */}
        <div className="flex items-center gap-3.5 mb-2">
          <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
            04
          </div>
          <div>
            <h3 className="text-primary">
              Board of directors
            </h3>
            <p className="text-secondary mt-0.5">
              Board of directors • Total entered: {fields.length}
            </p>
          </div>
        </div>

        {/* Directors List */}
        <div className="space-y-6">
          {fields.map((directorRow, index) => {
            const directorErrors = errors.directors?.[index];
            const liveDirector = watchedDirectors?.[index] || directorRow;

            return (
              <DirectorCard
                key={directorRow.id}
                index={index}
                directorRow={directorRow}
                liveDirector={liveDirector}
                directorErrors={directorErrors ?? undefined}
                totalDirectors={fields.length}
                isReadOnly={isReadOnly}
                control={control}
                register={register}
                setValue={setValue}
                validationTarget={validationTarget}
                documents={documents}
                onDelete={() =>
                  handleRemoveDirector(index, directorRow.id, liveDirector.directorKey)
                }
              />
            );
          })}

          {fields.length === 0 && isReadOnly && (
            <p className="text-xs text-secondary italic">No board of directors recorded.</p>
          )}

          {/* Add Director Dashed Button */}
          {!isReadOnly && (
            <Button
              id="fpc-add-director"
              data-tour="fpc-add-director"
              type="button"
              variant="outline"
              disabled={fields.length >= 20}
              onClick={handleAddDirector}
              className="w-full py-3.5 px-4 rounded-xl border-dashed border-neutral-300 hover:border-neutral-400 bg-white hover:bg-neutral-50/50 text-secondary hover:text-primary text-xs sm:text-sm font-semibold shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
              leadingIcon={<Plus className="w-4 h-4" />}
            >
              {fields.length >= 20 ? 'Maximum Directors Limit Reached (20)' : 'Add Director'}
            </Button>
          )}
        </div>
      </Card>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onPreviousStep}
          className="rounded-full px-6 py-2.5 text-xs font-semibold"
        >
          ← Previous Step
        </Button>
        {isReadOnly ? (
          onNextStep && (
            <Button
              type="button"
              variant="primary"
              onClick={onNextStep}
              className="rounded-full px-7 py-2.5 text-xs font-semibold shadow-2xs"
            >
              Next: Logo & Documents →
            </Button>
          )
        ) : (
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting || isSaving}
            loadingText="Saving directors..."
            className="rounded-full px-7 py-2.5 text-xs font-semibold shadow-2xs"
          >
            Save and Continue →
          </Button>
        )}
      </div>
    </form>
  );
});

FpcBoardOfDirectorsForm.displayName = 'FpcBoardOfDirectorsForm';
