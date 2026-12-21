import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { TourDemoId, TourId } from '../types/tour.types';

export type TourRunMode = 'auto' | 'replay';

export interface TourStackFrame {
  tourId: TourId;
  tourVersion: number;
  activeDemoId: TourDemoId | null;
  stepIndex: number;
  mode: TourRunMode;
}

export interface HomeTourState {
  isOpen: boolean;
  tourId: TourId | null;
  tourVersion: number;
  activeDemoId: TourDemoId | null;
  currentStepIndex: number;
  mode: TourRunMode;
  /** Parent tour stack enabling nested "Explore this section" → "Return to parent tour". */
  parentStack: TourStackFrame[];
  /** Tracks which `userId:tourId:version:scopeKey` combos already auto-started in this session. */
  autoStartedKeys: string[];
  /** Incremented whenever the user explicitly clicks Help -> Home Tour to trigger replay. */
  replayRequestId: number;
}

const initialState: HomeTourState = {
  isOpen: false,
  tourId: null,
  tourVersion: 1,
  activeDemoId: null,
  currentStepIndex: 0,
  mode: 'auto',
  parentStack: [],
  autoStartedKeys: [],
  replayRequestId: 0,
};

export const tourSlice = createSlice({
  name: 'homeTour',
  initialState,
  reducers: {
    startTour: (
      state,
      action: PayloadAction<{
        tourId: TourId;
        tourVersion: number;
        mode: TourRunMode;
        demoId?: TourDemoId | null;
        autoStartKey?: string;
        startIndex?: number;
      }>
    ) => {
      const { tourId, tourVersion, mode, demoId = null, autoStartKey, startIndex = 0 } = action.payload;
      if (mode === 'auto' && autoStartKey) {
        if (!state.autoStartedKeys.includes(autoStartKey)) {
          state.autoStartedKeys.push(autoStartKey);
        }
      }
      state.isOpen = true;
      state.tourId = tourId;
      state.tourVersion = tourVersion;
      state.activeDemoId = demoId;
      state.mode = mode;
      state.currentStepIndex = Math.max(0, startIndex);
      state.parentStack = [];
    },
    enterChildTour: (
      state,
      action: PayloadAction<{
        tourId: TourId;
        tourVersion: number;
        demoId?: TourDemoId | null;
      }>
    ) => {
      if (state.isOpen && state.tourId) {
        state.parentStack.push({
          tourId: state.tourId,
          tourVersion: state.tourVersion,
          activeDemoId: state.activeDemoId,
          stepIndex: state.currentStepIndex,
          mode: state.mode,
        });
      }
      state.isOpen = true;
      state.tourId = action.payload.tourId;
      state.tourVersion = action.payload.tourVersion;
      state.activeDemoId = action.payload.demoId ?? null;
      state.mode = 'replay';
      state.currentStepIndex = 0;
    },
    returnToParentTour: (state) => {
      const parent = state.parentStack.pop();
      if (!parent) {
        state.isOpen = false;
        state.activeDemoId = null;
        state.currentStepIndex = 0;
        return;
      }
      state.isOpen = true;
      state.tourId = parent.tourId;
      state.tourVersion = parent.tourVersion;
      state.activeDemoId = parent.activeDemoId;
      state.currentStepIndex = parent.stepIndex;
      state.mode = parent.mode;
    },
    requestTourReplay: (state) => {
      state.replayRequestId += 1;
    },
    setTourStepIndex: (state, action: PayloadAction<number>) => {
      state.currentStepIndex = Math.max(0, action.payload);
    },
    closeTour: (state) => {
      state.isOpen = false;
      state.activeDemoId = null;
      state.currentStepIndex = 0;
      state.parentStack = [];
    },
    resetTourState: () => initialState,
  },
});

export const {
  startTour,
  enterChildTour,
  returnToParentTour,
  requestTourReplay,
  setTourStepIndex,
  closeTour,
  resetTourState,
} = tourSlice.actions;

export default tourSlice.reducer;
