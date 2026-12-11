import React from 'react';
import { Button, Card } from '../../../../shared/components';
import type { SurveyCompareResultDto } from '../../api/farmerSurveysApi';

export interface SurveyComparisonCardProps {
  compareResult: SurveyCompareResultDto;
  onClear: () => void;
}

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
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-200 text-secondary">
              <th className="py-2 px-2">Section</th>
              <th className="py-2 px-2">Field</th>
              <th className="py-2 px-2">Left Value</th>
              <th className="py-2 px-2">Right Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {compareResult.differences.map((d, idx) => (
              <tr key={`${d.section}-${d.field}-${idx}`}>
                <td className="py-2 px-2 font-medium">{d.section}</td>
                <td className="py-2 px-2">{d.field}</td>
                <td className="py-2 px-2 text-secondary">{d.leftValue ?? '—'}</td>
                <td className="py-2 px-2 font-semibold text-primary">{d.rightValue ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </Card>
);

export default SurveyComparisonCard;
