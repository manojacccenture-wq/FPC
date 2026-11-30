import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { useWizardNavigation } from './useWizardNavigation';
import { useWizardValidation } from './useWizardValidation';
import type { WizardValidationError } from './types';

const createWrapper = (initialUrl = '/') => {
  return function RouterWrapper({ children }: { children: React.ReactNode }) {
    return <MemoryRouter initialEntries={[initialUrl]}>{children}</MemoryRouter>;
  };
};

describe('useWizardNavigation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
  });

  it('initializes to step 1 by default when no search param exists', () => {
    const { result } = renderHook(
      () => useWizardNavigation({ totalSteps: 8 }),
      { wrapper: createWrapper('/fpc/register') }
    );

    expect(result.current.currentStep).toBe(1);
    expect(result.current.canGoBack).toBe(false);
    expect(result.current.canGoNext).toBe(true);
    expect(result.current.isFirstStep).toBe(true);
    expect(result.current.isLastStep).toBe(false);
  });

  it('reads initial step from search params when syncQueryParam is true', () => {
    const { result } = renderHook(
      () => useWizardNavigation({ totalSteps: 8, queryParamKey: 'step' }),
      { wrapper: createWrapper('/fpc/register?token=test-token&step=4') }
    );

    expect(result.current.currentStep).toBe(4);
    expect(result.current.canGoBack).toBe(true);
    expect(result.current.canGoNext).toBe(true);
  });

  it('navigates directly using goToStep with clamping', () => {
    const onStepChange = vi.fn();
    const { result } = renderHook(
      () => useWizardNavigation({ totalSteps: 8, onStepChange }),
      { wrapper: createWrapper('/fpc/register') }
    );

    act(() => {
      result.current.goToStep(5);
    });

    expect(result.current.currentStep).toBe(5);
    expect(onStepChange).toHaveBeenCalledWith(1, 5);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });

    // Clamps out-of-range steps
    act(() => {
      result.current.goToStep(99);
    });
    expect(result.current.currentStep).toBe(8);
    expect(result.current.isLastStep).toBe(true);
    expect(result.current.canGoNext).toBe(false);
  });

  it('advances with goNext and decrements with goPrevious', () => {
    const { result } = renderHook(
      () => useWizardNavigation({ totalSteps: 4 }),
      { wrapper: createWrapper('/fpc/farmers/new') }
    );

    act(() => {
      result.current.goNext();
    });
    expect(result.current.currentStep).toBe(2);

    act(() => {
      result.current.goPrevious();
    });
    expect(result.current.currentStep).toBe(1);
  });
});

describe('useWizardValidation', () => {
  const sampleErrors: WizardValidationError[] = [
    { step: 1, stepTitle: 'Basic Details', field: 'cin', message: 'CIN is required', selector: '#cin' },
    { step: 2, stepTitle: 'Legal', field: 'pan', message: 'PAN is invalid', selector: '#pan' },
  ];

  it('manages error lists and active target dispatch', () => {
    const { result } = renderHook(() => useWizardValidation());

    expect(result.current.errors).toEqual([]);
    expect(result.current.activeTarget).toBeNull();

    act(() => {
      result.current.setErrors(sampleErrors);
    });
    expect(result.current.errors).toHaveLength(2);

    const onNavigate = vi.fn();
    act(() => {
      result.current.navigateToError(sampleErrors[1], onNavigate);
    });

    expect(onNavigate).toHaveBeenCalledWith(2);
    expect(result.current.activeTarget?.error).toEqual(sampleErrors[1]);
    expect(typeof result.current.activeTarget?.nonce).toBe('number');

    act(() => {
      result.current.clearErrors();
    });
    expect(result.current.errors).toEqual([]);
    expect(result.current.activeTarget).toBeNull();
  });

  it('navigates to first error automatically', () => {
    const { result } = renderHook(() => useWizardValidation(sampleErrors));
    const onNavigate = vi.fn();

    act(() => {
      const dispatched = result.current.navigateToFirstError(onNavigate);
      expect(dispatched).toBe(true);
    });

    expect(onNavigate).toHaveBeenCalledWith(1);
    expect(result.current.activeTarget?.error.field).toBe('cin');
  });
});
