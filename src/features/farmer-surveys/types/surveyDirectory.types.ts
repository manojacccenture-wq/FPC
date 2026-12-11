export interface SurveyFilters {
  search: string;
  kindFilter: string;
  statusFilter: string;
  yearFilter: string;
}

export interface SurveyCompareSelection {
  compareLeftId: string;
  compareRightId: string;
}

export interface CreateSurveyDraftModalState {
  showCreateModal: boolean;
  selectedFarmerId: string;
  newKind: 'INITIAL_BASELINE' | 'ANNUAL_SURVEY';
  newYear: string;
  sourceSurveyId: string;
  prefillFromSource: boolean;
}
