import React from 'react';
import { Button, Card, Table, type TableColumn } from '../../../../shared/components';
import type { SurveyCompareResultDto } from '../../api/farmerSurveysApi';

export interface SurveyComparisonCardProps {
  compareResult: SurveyCompareResultDto;
  onClear: () => void;
}

const COMPARISON_COLUMNS: ReadonlyArray<
  TableColumn<SurveyCompareResultDto['differences'][number]>
> = [
  { id: 'section', header: 'Section', tone: 'medium', cell: (d) => d.section },
  { id: 'field', header: 'Field', cell: (d) => d.field },
  { id: 'leftValue', header: 'Left Value', tone: 'secondary', cell: (d) => d.leftValue ?? '—' },
  { id: 'rightValue', header: 'Right Value', tone: 'strong', cell: (d) => d.rightValue ?? '—' },
];

export const SurveyComparisonCard: React.FC<SurveyComparisonCardProps> = ({
  compareResult,
  onClear,
}) => (
  <Card className="p-5 space-y-3 border border-[#0F4C36]/30">
    <div className="flex items-center justify-between">
      <h3 className="text-sm font-bold text-primary">
        Survey Comparison: {compareResult.leftSurvey.surveyYear} v
        {compareResult.leftSurvey.versionNumber} vs {compareResult.rightSurvey.surveyYear} v
        {compareResult.rightSurvey.versionNumber}
      </h3>
      <Button variant="ghost" size="xs" onClick={onClear}>
        Clear
      </Button>
    </div>
    {compareResult.differences.length === 0 ? (
      <p className="text-xs text-secondary">
        No differences detected across header or child subsections.
      </p>
    ) : (
      <Table
        ariaLabel="Survey comparison differences"
        data={compareResult.differences}
        columns={COMPARISON_COLUMNS}
        getRowKey={(d, idx) => `${d.section}-${d.field}-${idx}`}
        className="text-xs"
      />
    )}
  </Card>
);

export default SurveyComparisonCard;
