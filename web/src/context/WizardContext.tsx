'use client';

import { formatWizardPrompt } from '@/lib/wizard-prompt';
import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { WizardCategory, getCategoriesForModel } from '@/lib/categories';
import { defaultModel, getModel, type ModelId } from '@/lib/registry';

/** Every id saved work can hold: current models and retired ones. */
export type ModelType = ModelId;

function isVideoModelType(model: ModelType): boolean {
  return getModel(model).kind === 'video';
}

interface WizardState {
  model: ModelType;
  currentStep: number;
  formData: Record<string, string>;
  categories: WizardCategory[];
}

interface WizardContextType {
  state: WizardState;
  currentCategory: WizardCategory | null;
  totalSteps: number;
  progress: number;
  isFirstStep: boolean;
  isLastStep: boolean;

  // Actions
  setModel: (model: ModelType) => void;
  restoreState: (savedState: WizardState) => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (step: number) => void;
  updateField: (key: string, value: string) => void;
  reset: () => void;
  getFormattedPrompt: () => string;
}

const WizardContext = createContext<WizardContextType | undefined>(undefined);

const initialState: WizardState = {
  model: defaultModel('image').id as ModelType,
  currentStep: 0,
  formData: {},
  categories: [],
};

export function WizardProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WizardState>(initialState);

  const setModel = useCallback((model: ModelType) => {
    const isVideo = isVideoModelType(model);
    const categories = getCategoriesForModel(isVideo ? 'video' : 'image');
    setState({
      model,
      currentStep: 0,
      formData: {},
      categories,
    });
  }, []);

  const restoreState = useCallback((savedState: WizardState) => {
    // Restore state from localStorage, but regenerate categories
    const isVideo = isVideoModelType(savedState.model);
    const categories = getCategoriesForModel(isVideo ? 'video' : 'image');
    setState({
      ...savedState,
      categories,
    });
  }, []);

  const nextStep = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentStep: Math.min(prev.currentStep + 1, prev.categories.length - 1),
    }));
  }, []);

  const prevStep = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentStep: Math.max(prev.currentStep - 1, 0),
    }));
  }, []);

  const goToStep = useCallback((step: number) => {
    setState((prev) => ({
      ...prev,
      currentStep: Math.max(0, Math.min(step, prev.categories.length - 1)),
    }));
  }, []);

  const updateField = useCallback((key: string, value: string) => {
    setState((prev) => ({
      ...prev,
      formData: {
        ...prev.formData,
        [key]: value,
      },
    }));
  }, []);

  const reset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentStep: 0,
      formData: {},
    }));
  }, []);

  const getFormattedPrompt = useCallback(
    () => formatWizardPrompt(state.model, state.formData),
    [state.model, state.formData]
  );

  const currentCategory = useMemo(() => {
    return state.categories[state.currentStep] || null;
  }, [state.categories, state.currentStep]);

  const totalSteps = state.categories.length;
  const progress = totalSteps > 0 ? ((state.currentStep + 1) / totalSteps) * 100 : 0;
  const isFirstStep = state.currentStep === 0;
  const isLastStep = state.currentStep === totalSteps - 1;

  const value: WizardContextType = {
    state,
    currentCategory,
    totalSteps,
    progress,
    isFirstStep,
    isLastStep,
    setModel,
    restoreState,
    nextStep,
    prevStep,
    goToStep,
    updateField,
    reset,
    getFormattedPrompt,
  };

  return (
    <WizardContext.Provider value={value}>
      {children}
    </WizardContext.Provider>
  );
}

export function useWizard() {
  const context = useContext(WizardContext);
  if (!context) {
    throw new Error('useWizard must be used within a WizardProvider');
  }
  return context;
}
