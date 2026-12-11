import React from 'react';
import { Alert, Button, Input, Modal, Select } from '../../../../shared/components';
import type { FarmerDto } from '../../../../shared/api/endpoints/farmers.endpoints';
import type { FarmerSurveySummaryDto } from '../../api/farmerSurveysApi';
import { CREATE_SURVEY_KIND_OPTIONS } from '../../constants/surveySections';
import type { CreateSurveyDraftModalState } from '../../types/surveyDirectory.types';

export interface CreateSurveyDraftModalProps {
  modalState: CreateSurveyDraftModalState;
  farmers: readonly FarmerDto[];
  approvedForSelectedFarmer: readonly FarmerSurveySummaryDto[];
  hasPrefillPreview: boolean;
  isCreating: boolean;
  onClose: () => void;
  onSelectFarmer: (farmerId: string) => void;
  onKindChange: (kind: 'INITIAL_BASELINE' | 'ANNUAL_SURVEY') => void;
  onYearChange: (year: string) => void;
  onSelectSourceSurvey: (surveyId: string) => void;
  onPrefillFromSourceChange: (checked: boolean) => void;
  onCreate: () => void;
}

export const CreateSurveyDraftModal: React.FC<CreateSurveyDraftModalProps> = ({
  modalState,
  farmers,
  approvedForSelectedFarmer,
  hasPrefillPreview,
  isCreating,
  onClose,
  onSelectFarmer,
  onKindChange,
  onYearChange,
  onSelectSourceSurvey,
  onPrefillFromSourceChange,
  onCreate,
}) => (
  <Modal
    isOpen={modalState.showCreateModal}
    onClose={onClose}
    title="Start Baseline or Annual Survey Draft"
    description="Annual Surveys can be created for any positive year (> 0) and optionally prefilled from an approved survey."
    footer={
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" isLoading={isCreating} onClick={onCreate}>
          Create Survey Draft
        </Button>
      </div>
    }
  >
    <div className="space-y-4">
      <Select
        label="Select Farmer"
        required
        value={modalState.selectedFarmerId}
        onChange={(e) => onSelectFarmer(e.target.value)}
        options={[
          { value: '', label: 'Select a registered farmer' },
          ...farmers.map((f) => ({
            value: f.id,
            label: `${f.fullName} (${f.memberCode}) · ${f.village}`,
          })),
        ]}
      />
      <Select
        label="Survey Kind"
        value={modalState.newKind}
        onChange={(e) => onKindChange(e.target.value as 'INITIAL_BASELINE' | 'ANNUAL_SURVEY')}
        options={CREATE_SURVEY_KIND_OPTIONS}
      />
      <Input
        label="Survey Year (Unrestricted)"
        type="number"
        min="1"
        max="32767"
        value={modalState.newYear}
        onChange={(e) => onYearChange(e.target.value)}
        helperText="Supports any historical, current, or future planning year (> 0)."
      />
      {approvedForSelectedFarmer.length > 0 && (
        <Select
          label="Prefill From Approved Survey (Optional)"
          value={modalState.sourceSurveyId}
          onChange={(e) => onSelectSourceSurvey(e.target.value)}
          options={[
            { value: '', label: 'Start Blank' },
            ...approvedForSelectedFarmer.map((s) => ({
              value: s.id,
              label: `${s.surveyKind} ${s.surveyYear} v${s.versionNumber} (${s.totalLandAcres} ac)`,
            })),
          ]}
        />
      )}
      {hasPrefillPreview && (
        <Alert tone="info" variant="soft" size="sm">
          Prefill Preview Ready (masked PII preserved; original approved survey stays untouched).
        </Alert>
      )}
      {modalState.sourceSurveyId && (
        <label className="flex items-center gap-2 text-xs text-primary">
          <input
            type="checkbox"
            checked={modalState.prefillFromSource}
            onChange={(e) => onPrefillFromSourceChange(e.target.checked)}
          />
          Copy subsections &amp; child rows into new Draft
        </label>
      )}
    </div>
  </Modal>
);

export default CreateSurveyDraftModal;
