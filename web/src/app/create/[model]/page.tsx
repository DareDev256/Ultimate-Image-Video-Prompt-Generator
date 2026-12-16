'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, Sparkles } from 'lucide-react';
import { Particles } from '@/components/effects/Particles';
import { InspirationButton } from '@/components/inspiration';
import { WizardProgress } from '@/components/wizard/WizardProgress';
import { WizardStep } from '@/components/wizard/WizardStep';
import { TapWizard } from '@/components/wizard/TapWizard';
import { WizardProvider, useWizard, ModelType } from '@/context/WizardContext';
import { MODEL_NAMES, MODEL_COLORS, isMenuModel, isValidModel, liveId } from '@/lib/models';

function WizardContent() {
  const router = useRouter();
  const params = useParams();
  const modelId = params.model as ModelType;

  const {
    state,
    currentCategory,
    totalSteps,
    isFirstStep,
    isLastStep,
    setModel,
    restoreState,
    nextStep,
    prevStep,
  } = useWizard();

  const [direction, setDirection] = useState(0);
  // Tap mode (five one-tap questions) is the default; the nine-step wizard
  // with every field is one tap away for people who want it.
  const [mode, setMode] = useState<'tap' | 'detail'>('tap');

  // Initialize model on mount - restore from localStorage if available
  useEffect(() => {
    if (isValidModel(modelId) && !isMenuModel(modelId)) {
      // A retired engine in an old link: open the one that replaced it.
      const live = liveId(modelId);
      router.replace(live ? `/create/${live}` : '/create');
    } else if (isValidModel(modelId)) {
      const savedState = localStorage.getItem('wizardState');
      if (savedState) {
        const parsed = JSON.parse(savedState);
        if (parsed.model === modelId && Object.keys(parsed.formData || {}).length > 0) {
          restoreState(parsed);
          return;
        }
      }
      setModel(modelId);
    } else {
      router.push('/create');
    }
  }, [modelId, setModel, restoreState, router]);

  const handleNext = useCallback(() => {
    setDirection(1);
    if (isLastStep) {
      // Go to preview page
      router.push(`/create/${modelId}/preview`);
    } else {
      nextStep();
    }
  }, [isLastStep, nextStep, router, modelId]);

  const handlePrev = useCallback(() => {
    setDirection(-1);
    if (isFirstStep) {
      setMode('tap');
    } else {
      prevStep();
    }
  }, [isFirstStep, prevStep]);

  // Keyboard navigation (skip if user is typing in an input)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Tap mode handles its own keys; arrows and Enter here would skip questions.
      if (mode !== 'detail') return;
      // Don't intercept keyboard when user is typing
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      if (isTyping) return;

      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'Backspace') {
        handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev, mode]);

  // Save state to localStorage on changes
  useEffect(() => {
    if (state.model && Object.keys(state.formData).length > 0) {
      localStorage.setItem('wizardState', JSON.stringify(state));
    }
  }, [state]);

  if (!currentCategory) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        >
          <Sparkles className="w-8 h-8 text-[var(--color-primary)]" />
        </motion.div>
      </div>
    );
  }

  if (mode === 'tap') {
    // Keyed by engine so a switch starts on the new engine's first open question.
    return <TapWizard key={modelId} modelId={modelId} onDetail={() => setMode('detail')} />;
  }

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden">
      {/* Particle Background */}
      <Particles />

      {/* Header */}
      <header className="relative z-10 px-6 py-4 border-b border-[var(--color-border)]">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button
            onClick={handlePrev}
            className="flex items-center gap-2 text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors"
          >
            <ArrowLeft size={20} />
            <span className="text-sm font-medium tracking-wider">
              {isFirstStep ? 'TAP MODE' : 'BACK'}
            </span>
          </button>

          <div className="flex items-center gap-3">
            <span
              className="px-3 py-1 text-xs font-bold tracking-wider rounded-full"
              style={{
                backgroundColor: `${MODEL_COLORS[modelId]}20`,
                color: MODEL_COLORS[modelId],
                border: `1px solid ${MODEL_COLORS[modelId]}40`,
              }}
            >
              {MODEL_NAMES[modelId]}
            </span>
          </div>

          <button
            onClick={() => router.push(`/create/${modelId}/preview`)}
            className="flex items-center gap-2 text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors"
          >
            <Eye size={20} />
            <span className="text-sm font-medium tracking-wider">PREVIEW</span>
          </button>
        </div>
      </header>

      {/* Progress */}
      <div className="relative z-10 px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <WizardProgress />
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 relative z-10 px-6 py-8 overflow-y-auto">
        <div className="max-w-2xl mx-auto">
          <AnimatePresence mode="popLayout" custom={direction}>
            <WizardStep
              key={currentCategory.id}
              category={currentCategory}
              direction={direction}
            />
          </AnimatePresence>
        </div>
      </main>

      {/* Footer Navigation */}
      <footer className="relative z-10 px-6 py-6 border-t border-[var(--color-border)]">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          {/* Previous button */}
          <motion.button
            onClick={handlePrev}
            className="btn btn-ghost"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <ArrowLeft size={18} />
            <span>{isFirstStep ? 'Tap mode' : 'Previous'}</span>
          </motion.button>

          {/* Step indicator */}
          {/* Hidden on phones: the progress bar above already says it, and
              here it wrapped onto two lines between the buttons. */}
          <div className="hidden sm:block text-[var(--color-text-muted)] text-sm">
            Step {state.currentStep + 1} of {totalSteps}
          </div>

          {/* Next button */}
          <motion.button
            onClick={handleNext}
            className={`btn ${isLastStep ? 'btn-secondary' : 'btn-primary'}`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <span>{isLastStep ? 'Preview' : 'Next'}</span>
            {isLastStep ? <Eye size={18} /> : <ArrowRight size={18} />}
          </motion.button>
        </div>
      </footer>

      {/* Keyboard hints */}
      <div className="hidden md:block absolute bottom-20 left-1/2 -translate-x-1/2 text-[var(--color-text-muted)] text-xs opacity-50">
        Use ← → arrows or Enter to navigate
      </div>

      {/* Inspiration Panel */}
      <InspirationButton liftAboveFooter />
    </div>
  );
}

export default function WizardPage() {
  return (
    <WizardProvider>
      <WizardContent />
    </WizardProvider>
  );
}
