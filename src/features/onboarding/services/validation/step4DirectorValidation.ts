import {
  buildSlotKey,
  DIRECTOR_IDENTITY_DOCUMENTS,
  directorUploadKey,
} from '../../constants/documentTypes';
import {
  boardOfDirectorsSchema,
  strictDateOfBirthSchema,
  type BoardOfDirectorsFormValues,
} from '../../schemas/boardOfDirectors.schema';
import type { StepValidationError } from '../../types';
import { findMatchingStoredDoc } from './step5DocumentValidation';
import { mapStep4Selector, pushUniqueError } from './stepSelectorMapper';
import {
  REGISTRATION_STEP_TITLES,
  type RegistrationValidationContext,
} from './validation.types';

/**
 * Validates Step 4 Board of Directors schema and backend identity parity rules:
 * unique `directorKey`, mandatory strict DOB, and 3 director identity attachments.
 */
export function validateStepFourDirectors(
  rawStep4: Partial<BoardOfDirectorsFormValues> | null | undefined,
  context: RegistrationValidationContext | undefined,
  errors: StepValidationError[]
): void {
  const stepTitle = REGISTRATION_STEP_TITLES[4];
  const step4 = rawStep4 ?? { directors: [] };
  const directors = step4.directors ?? [];
  const pendingFiles = context?.pendingFiles;
  const storedDocuments = context?.storedDocuments;

  const parsed = boardOfDirectorsSchema.safeParse(step4);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path.join('.') || 'directors';
      const idx = typeof issue.path[1] === 'number' ? issue.path[1] : undefined;
      const dirKey = idx !== undefined ? directors[idx]?.directorKey : undefined;
      pushUniqueError(errors, {
        step: 4,
        stepTitle,
        field,
        selector: mapStep4Selector(issue.path, directors),
        message: issue.message,
        directorKey: dirKey,
      });
    }
  }

  // Backend DirectorIdentityRules parity: unique directorKey, mandatory DOB, and 3 identity documents
  const seenKeys = new Set<string>();
  directors.forEach((director, index) => {
    const directorKey = (director.directorKey || director.id || '').trim();
    const label = director.fullName?.trim()
      ? `Director ${index + 1} (${director.fullName.trim()})`
      : `Director ${index + 1}`;

    if (!directorKey) {
      pushUniqueError(errors, {
        step: 4,
        stepTitle,
        field: `directors.${index}.directorKey`,
        selector: `#director-name-${index}`,
        message: `${label} – a stable director identifier is missing.`,
      });
      return;
    }

    if (seenKeys.has(directorKey.toLowerCase())) {
      pushUniqueError(errors, {
        step: 4,
        stepTitle,
        field: `directors.${index}.fullName`,
        selector: `#director-name-${index}`,
        message: `${label} – duplicate director identifier. Re-add this director record.`,
        directorKey,
      });
    }
    seenKeys.add(directorKey.toLowerCase());

    const dobCheck = strictDateOfBirthSchema.safeParse(director.dateOfBirth ?? '');
    if (!dobCheck.success) {
      pushUniqueError(errors, {
        step: 4,
        stepTitle,
        field: `directors.${index}.dateOfBirth`,
        selector: `#director-dob-${index}`,
        message: `${label} – ${dobCheck.error.issues[0]?.message || 'Date of birth is required'}`,
        directorKey,
      });
    }

    for (const docConfig of DIRECTOR_IDENTITY_DOCUMENTS) {
      const fileName = director[docConfig.key]?.trim();
      const savedDocId = director[docConfig.idKey]?.trim();
      const pendingUpload = pendingFiles?.step4?.[directorUploadKey(directorKey, docConfig.key)];
      const storedMatch = findMatchingStoredDoc(storedDocuments, docConfig.documentType, directorKey);
      const hasValidAttachment =
        Boolean(pendingUpload) || Boolean(savedDocId && fileName) || Boolean(storedMatch?.fileName);

      if (!hasValidAttachment) {
        pushUniqueError(errors, {
          step: 4,
          stepTitle,
          field: `directors.${index}.${docConfig.key}`,
          selector: `#director-${directorKey}-${docConfig.key}`,
          message: `${label} – ${docConfig.label} upload is required.`,
          directorKey,
          slotKey: buildSlotKey(docConfig.documentType, directorKey),
        });
      }
    }
  });
}
