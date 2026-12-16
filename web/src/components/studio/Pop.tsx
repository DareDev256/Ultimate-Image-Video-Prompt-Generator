'use client';

/**
 * A popover that opens in place and grows out of the control that opened it.
 * On phones it is a sheet from the bottom edge. Escape or a press outside
 * closes it and focus goes back to the control.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

interface PopProps {
  label: string;
  /** The trigger's contents. */
  trigger: ReactNode;
  triggerClass: string;
  triggerLabel?: string;
  wide?: boolean;
  /** Open below the trigger instead of above (the prompt box sits at the bottom, so above is the default). */
  below?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  title?: string;
  /** Extra class on the wrapper, for showing a control at one size only. */
  className?: string;
}

export function Pop({ label, trigger, triggerClass, triggerLabel, wide, below, open, onOpenChange, children, title, className }: PopProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const [shift, setShift] = useState(0);

  // Keep the panel on screen: slide it left when it would run off the right edge.
  useLayoutEffect(() => {
    if (!open || !panel.current || !anchor.current) return;
    if (window.matchMedia('(max-width: 767px)').matches) {
      const r = anchor.current.getBoundingClientRect();
      panel.current.style.setProperty('--st-ox', `${r.left + r.width / 2}px`);
      return;
    }
    const a = anchor.current.getBoundingClientRect();
    const w = panel.current.offsetWidth;
    const over = a.left + w - (window.innerWidth - 12);
    // 88px keeps it clear of the rail.
    const next = over > 0 ? -Math.min(over, Math.max(0, a.left - 88)) : 0;
    setShift(next);
    panel.current.style.setProperty('--st-ox', `${Math.min(w - 12, a.width / 2 - next)}px`);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus], button, input, a[href]');
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOpenChange(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!anchor.current?.contains(e.target as Node)) onOpenChange(false);
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Node && !anchor.current?.contains(e.target)) onOpenChange(false);
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('focusin', onFocus);
    };
  }, [open, onOpenChange]);

  return (
    <span className={`st-anchor${className ? ` ${className}` : ''}`} ref={anchor}>
      <button
        ref={button}
        type="button"
        className={triggerClass}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={triggerLabel}
        onClick={() => onOpenChange(!open)}
      >
        {trigger}
      </button>
      {open && (
        <>
          <span className="st-scrim" onClick={() => onOpenChange(false)} aria-hidden="true" />
          <div
            ref={panel}
            id={id}
            role="dialog"
            aria-label={label}
            className={`st-pop${wide ? ' is-wide' : ''}${below ? ' is-below' : ''}`}
            style={{ left: shift }}
          >
            <div className="st-pop-head">
              <span className="st-pop-title">{title ?? label}</span>
              <button
                type="button"
                className="st-pop-close"
                aria-label={`Close ${label}`}
                onClick={() => {
                  onOpenChange(false);
                  button.current?.focus();
                }}
              >
                ×
              </button>
            </div>
            {children}
          </div>
        </>
      )}
    </span>
  );
}
