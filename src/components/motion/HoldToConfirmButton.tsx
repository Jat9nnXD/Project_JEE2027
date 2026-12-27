import React, { useCallback, useEffect, useRef, useState } from 'react';

interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  durationMs?: number;
  className?: string;
  label?: string;
  holdingLabel?: string;
  ariaLabel: string;
  title?: string;
  children: React.ReactNode;
}

export const HoldToConfirmButton: React.FC<HoldToConfirmButtonProps> = ({
  onConfirm,
  durationMs = 1200,
  className = 'btn btn-ghost btn-sm',
  label,
  holdingLabel = 'Hold…',
  ariaLabel,
  title,
  children,
}) => {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const cancel = useCallback(() => {
    setHolding(false);
    setProgress(0);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => cancel, [cancel]);

  const startHold = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      cancel();
      setHolding(true);
      startRef.current = performance.now();

      const tick = () => {
        const elapsed = performance.now() - startRef.current;
        const pct = Math.min(1, elapsed / durationMs);
        setProgress(pct);
        if (pct < 1) {
          rafRef.current = window.requestAnimationFrame(tick);
        }
      };
      rafRef.current = window.requestAnimationFrame(tick);

      timerRef.current = window.setTimeout(() => {
        cancel();
        onConfirm();
      }, durationMs);
    },
    [cancel, durationMs, onConfirm]
  );

  const remainingSec = Math.max(0.1, ((1 - progress) * durationMs) / 1000).toFixed(1);

  return (
    <button
      type="button"
      className={`hold-confirm-btn ${holding ? 'is-holding' : ''} ${className}`}
      onPointerDown={startHold}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onBlur={cancel}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={ariaLabel}
      title={title ?? `Hold ${(durationMs / 1000).toFixed(1)}s to confirm`}
    >
      <span
        className="hold-confirm-fill"
        style={{
          transform: `scaleX(${progress})`,
        }}
        aria-hidden="true"
      />
      <span className="hold-confirm-content">
        {children}
        {(label || holding) && (
          <span className="hold-confirm-text">
            {holding ? `${holdingLabel} ${remainingSec}s` : label}
          </span>
        )}
      </span>
    </button>
  );
};
