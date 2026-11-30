import { encodeSegment, buildUrl } from '../utils/urlBuilder';

export const FARMER_SURVEY_ENDPOINTS = {
  ROOT: '/farmer-surveys',
  BY_FARMER: (farmerId: string) => `/farmer-surveys/farmer/${encodeSegment(farmerId)}`,
  BY_ID: (surveyId: string) => `/farmer-surveys/${encodeSegment(surveyId)}`,
  PREFILL_PREVIEW: (farmerId: string, sourceSurveyId?: string) =>
    buildUrl(`/farmer-surveys/farmer/${encodeSegment(farmerId)}/prefill-preview`, sourceSurveyId ? { sourceSurveyId } : undefined),
  CREATE_DRAFT: (farmerId: string) => `/farmer-surveys/farmer/${encodeSegment(farmerId)}/drafts`,
  CREATE_AMENDMENT: (sourceSurveyId: string) => `/farmer-surveys/${encodeSegment(sourceSurveyId)}/amendments`,
  SUBMIT: (surveyId: string) => `/farmer-surveys/${encodeSegment(surveyId)}/submit`,
  APPROVE: (surveyId: string) => `/farmer-surveys/${encodeSegment(surveyId)}/approve`,
  COMPARE: (leftSurveyId: string, rightSurveyId: string) =>
    buildUrl('/farmer-surveys/compare', { leftSurveyId, rightSurveyId }),
  DELETE_DRAFT: (surveyId: string) => `/farmer-surveys/${encodeSegment(surveyId)}/draft`,
  DOCUMENTS: (surveyId: string) => `/farmer-surveys/${encodeSegment(surveyId)}/documents`,
  DOCUMENT_CONTENT: (surveyId: string, documentId: string, download?: boolean) =>
    buildUrl(`/farmer-surveys/${encodeSegment(surveyId)}/documents/${encodeSegment(documentId)}/content`, download ? { download: true } : undefined),
} as const;
