'use client';

/**
 * A popover that opens in place and grows out of the control that opened it.
 * On phones it is a sheet from the bottom edge. Escape or a press outside
 * closes it and focus goes back to the control.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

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
  // On phones the sheet is moved out to the studio root: a fixed element
  // inside a sideways scroller (the chip row) is clipped by iOS Safari.
  const [host, setHost] = useState<Element | null>(null);
  const within = (node: EventTarget | null) =>
    node instanceof Node && (!!anchor.current?.contains(node) || !!panel.current?.contains(node));

  // Keep the panel on screen: slide it left when it would run off the right edge.
  useLayoutEffect(() => {
    if (!open || !anchor.current) {
      setHost(null);
      return;
    }
    const phone = window.matchMedia('(max-width: 767px)').matches;
    setHost(phone ? anchor.current.closest('.st') : null);
    if (!panel.current) return;
    if (phone) {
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
  }, [open, host]);

  useEffect(() => {
    if (!open) return;
    const first = panel.current?.querySelector<HTMLElement>('[aria-pressed="true"], .st-opt, .st-look, input, button');
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOpenChange(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!within(e.target)) onOpenChange(false);
    };
    const onFocus = (e: FocusEvent) => {
      if (!within(e.target)) onOpenChange(false);
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('focusin', onFocus);
    };
    // `within` reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onOpenChange, host]);

  const sheet = (
        <>
          <span className="st-scrim" onClick={() => onOpenChange(false)} aria-hidden="true" />
          <div
            ref={panel}
            id={id}
            role="dialog"
            aria-label={label}
            className={`st-pop${wide ? ' is-wide' : ''}${below ? ' is-below' : ''}`}
            style={host ? undefined : { left: shift }}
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
  );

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
      {open && (host ? createPortal(sheet, host) : sheet)}
    </span>
  );
}
