import React from 'react';
import { WizardStepper } from '../../../shared/components/wizard/WizardStepper';
import type { OnboardingWizardStep, StepCompletionStatus } from '../types';

export interface OnboardingStepperProps {
  currentStep?: number;
  completedStepsCount?: number;
  stepStatuses?: Record<number, StepCompletionStatus>;
  className?: string;
  onStepClick?: (stepNumber: number) => void;
  disabled?: boolean;
}

const ONBOARDING_STEPS: OnboardingWizardStep[] = [
  { number: 1, id: 'basic', label: 'BASIC DETAILS', status: 'completed' },
  { number: 2, id: 'legal', label: 'LEGAL & REGISTRATION', status: 'completed' },
  { number: 3, id: 'financial', label: 'FINANCIAL INFORMATION', status: 'completed' },
  { number: 4, id: 'board', label: 'BOARD & DIRECTORS', status: 'completed' },
  { number: 5, id: 'documents', label: 'LOGO & DOCUMENTS', status: 'completed' },
  { number: 6, id: 'address', label: 'ADDRESS & LOCATION', status: 'completed' },
  { number: 7, id: 'business', label: 'BUSINESS ACTIVITIES', status: 'completed' },
  { number: 8, id: 'review', label: 'FINAL REVIEW', status: 'active' },
];

export const OnboardingStepper: React.FC<OnboardingStepperProps> = (props) => (
  <WizardStepper steps={ONBOARDING_STEPS} trackedStepCount={7} {...props} />
);
