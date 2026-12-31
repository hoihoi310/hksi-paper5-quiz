'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Calculator, Check, Copy, GripHorizontal, X } from 'lucide-react';
import type { Lang } from '@/lib/catalog';
import { UI_COPY } from '@/lib/i18n';
import {
  applyCalculatorAction,
  createInitialCalculatorState,
  formatCalculatorDisplay,
  formatExpressionPreview,
  type AngleMode,
  type CalculatorAction,
  type CalculatorState,
} from '@/lib/calculator-engine';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: Lang;
}

type CalcTab = 'basic' | 'scientific';

export default function ScientificCalculator({ open, onClose, lang }: Props) {
  const [state, setState] = useState<CalculatorState>(createInitialCalculatorState);
  const [tab, setTab] = useState<CalcTab>('basic');
  const [copied, setCopied] = useState(false);

  // Desktop draggable position (null = default anchored position)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const draggingRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const t = UI_COPY[lang].workspace;

  // Default to scientific on desktop, basic on narrow mobile screens
  useEffect(() => {
    if (!open) return;
    if (typeof window !== 'undefined' && window.innerWidth >= 640) {
      setTab('scientific');
    } else {
      setTab('basic');
    }
  }, [open]);

  const dispatch = useCallback((action: CalculatorAction) => {
    setState(prev => applyCalculatorAction(prev, action));
  }, []);

  // Keyboard shortcuts while calculator is open and focused
  const handleKeyDown = useCallback(
    (ev: React.KeyboardEvent<HTMLDivElement>) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        onClose();
        return;
      }
      if (ev.key >= '0' && ev.key <= '9') {
        ev.preventDefault();
        dispatch({ type: 'digit', value: ev.key });
      } else if (ev.key === '.') {
        ev.preventDefault();
        dispatch({ type: 'decimal' });
      } else if (ev.key === '+' || ev.key === '-' || ev.key === '*' || ev.key === '/') {
        ev.preventDefault();
        dispatch({ type: 'operator', op: ev.key });
      } else if (ev.key === '^') {
        ev.preventDefault();
        dispatch({ type: 'operator', op: '^' });
      } else if (ev.key === '(') {
        ev.preventDefault();
        dispatch({ type: 'openParen' });
      } else if (ev.key === ')') {
        ev.preventDefault();
        dispatch({ type: 'closeParen' });
      } else if (ev.key === 'Enter' || ev.key === '=') {
        ev.preventDefault();
        dispatch({ type: 'equals' });
      } else if (ev.key === 'Backspace') {
        ev.preventDefault();
        dispatch({ type: 'backspace' });
      } else if (ev.key === 'Delete') {
        ev.preventDefault();
        dispatch({ type: 'clearEntry' });
      } else if (ev.key === '%') {
        ev.preventDefault();
        dispatch({ type: 'unary', op: 'percent' });
      }
    },
    [dispatch, onClose]
  );

  // Desktop pointer drag handlers
  const handleDragStart = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window === 'undefined' || window.innerWidth < 640) return;
    if ((ev.target as HTMLElement).closest('button')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    draggingRef.current = {
      startX: ev.clientX,
      startY: ev.clientY,
      origX: rect.left,
      origY: rect.top,
    };
  };

  const handleDragMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !panelRef.current) return;
    const { startX, startY, origX, origY } = draggingRef.current;
    const rect = panelRef.current.getBoundingClientRect();
    const maxX = Math.max(8, window.innerWidth - rect.width - 8);
    const maxY = Math.max(8, window.innerHeight - rect.height - 8);
    const nextX = Math.min(maxX, Math.max(8, origX + (ev.clientX - startX)));
    const nextY = Math.min(maxY, Math.max(8, origY + (ev.clientY - startY)));
    setPos({ x: nextX, y: nextY });
  };

  const handleDragEnd = () => {
    draggingRef.current = null;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(state.display);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  if (!open) return null;

  const formattedDisplay = formatCalculatorDisplay(state.display, state.digitGrouping);
  const expressionPreview = formatExpressionPreview(state.tokens);

  const btnBase =
    'flex h-9 items-center justify-center rounded-md border text-xs font-semibold transition-colors select-none active:scale-[0.98]';
  const btnNum = `${btnBase} border-hairline bg-surface text-ink hover:bg-subtle`;
  const btnFn = `${btnBase} border-hairline bg-subtle text-ink-secondary hover:bg-ground hover:text-ink`;
  const btnOp = `${btnBase} border-pine/30 bg-pine/10 text-pine hover:bg-pine/20`;
  const btnDanger = `${btnBase} border-crimson-border bg-crimson-bg text-crimson hover:bg-crimson hover:text-on-shell`;
  const btnEq = `${btnBase} border-pine bg-pine text-on-shell hover:opacity-90`;
  const btnMem = (disabled: boolean) =>
    disabled
      ? `${btnBase} border-hairline bg-subtle/50 text-ink-muted/50 cursor-not-allowed`
      : btnFn;

  const desktopStyle: React.CSSProperties | undefined = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto', bottom: 'auto' }
    : undefined;

  return (
    <>
      {/* Mobile backdrop only */}
      <div
        className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[1px] sm:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-label={t.calculator}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        style={desktopStyle}
        className={`fixed z-50 flex flex-col overflow-hidden rounded-t-2xl border border-hairline bg-surface shadow-2xl outline-none sm:rounded-xl ${
          pos ? '' : 'inset-x-0 bottom-0 sm:inset-auto sm:bottom-6 sm:right-6'
        } ${tab === 'scientific' ? 'sm:w-[520px]' : 'sm:w-[320px]'} max-h-[85vh]`}
      >
        {/* Title Bar (Draggable on desktop) */}
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="flex items-center justify-between bg-shell px-3.5 py-2.5 text-on-shell sm:cursor-move"
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.calculator}</span>
            <GripHorizontal className="hidden h-3.5 w-3.5 opacity-50 sm:inline" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.calcClose}
            className="rounded p-1 text-on-shell/80 transition-colors hover:bg-shell-deep hover:text-on-shell"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Tabs & Digit Grouping */}
        <div className="flex items-center justify-between gap-2 border-b border-hairline bg-subtle/60 px-3 py-2">
          <div className="inline-flex rounded-md border border-hairline bg-surface p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab('basic')}
              className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                tab === 'basic'
                  ? 'bg-shell text-on-shell'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.calcBasic}
            </button>
            <button
              type="button"
              onClick={() => setTab('scientific')}
              className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                tab === 'scientific'
                  ? 'bg-shell text-on-shell'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.calcScientific}
            </button>
          </div>

          <button
            type="button"
            aria-pressed={state.digitGrouping}
            onClick={() => dispatch({ type: 'toggleDigitGrouping' })}
            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              state.digitGrouping
                ? 'border-pine bg-pine text-on-shell'
                : 'border-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink'
            }`}
          >
            {t.calcDigitGrouping}
          </button>
        </div>

        {/* Display & Copy Row */}
        <div className="space-y-2 p-3">
          <div className="rounded-lg border border-hairline bg-ground px-3 py-2 text-right font-mono">
            <div className="min-h-[1rem] truncate text-[11px] text-ink-muted">
              {expressionPreview || (state.hasMemory ? 'M' : '\u00A0')}
            </div>
            <div
              data-testid="calculator-display"
              className="truncate text-xl font-bold tabular-nums text-ink"
            >
              {formattedDisplay}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => dispatch({ type: 'unary', op: 'reciprocal' })}
              className={btnFn}
            >
              1/x
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="col-span-3 flex h-9 items-center justify-center gap-1.5 rounded-md border border-seal-border bg-seal-bg text-xs font-semibold text-seal transition-colors hover:opacity-90"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.calcCopied}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.calcCopy}
                </>
              )}
            </button>
          </div>

          {/* Keypad */}
          {tab === 'basic' ? (
            <div className="grid grid-cols-5 gap-1.5">
              {/* Memory Row */}
              <button
                type="button"
                disabled={!state.hasMemory}
                onClick={() => dispatch({ type: 'memory', op: 'MC' })}
                className={btnMem(!state.hasMemory)}
              >
                MC
              </button>
              <button
                type="button"
                disabled={!state.hasMemory}
                onClick={() => dispatch({ type: 'memory', op: 'MR' })}
                className={btnMem(!state.hasMemory)}
              >
                MR
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'memory', op: 'MS' })}
                className={btnFn}
              >
                MS
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'memory', op: 'M+' })}
                className={btnFn}
              >
                M+
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'memory', op: 'M-' })}
                className={btnFn}
              >
                M-
              </button>

              {/* Clear & Ops Row */}
              <button
                type="button"
                onClick={() => dispatch({ type: 'unary', op: 'negate' })}
                className={btnFn}
              >
                ±
              </button>
              <button type="button" onClick={() => dispatch({ type: 'clear' })} className={btnDanger}>
                C
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'backspace' })}
                className={btnDanger}
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'clearEntry' })}
                className={btnDanger}
              >
                CE
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'unary', op: 'percent' })}
                className={btnOp}
              >
                %
              </button>

              {/* 7 8 9 ÷ √ */}
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '7' })} className={btnNum}>
                7
              </button>
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '8' })} className={btnNum}>
                8
              </button>
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '9' })} className={btnNum}>
                9
              </button>
              <button type="button" onClick={() => dispatch({ type: 'operator', op: '/' })} className={btnOp}>
                ÷
              </button>
              <button type="button" onClick={() => dispatch({ type: 'unary', op: 'sqrt' })} className={btnFn}>
                √
              </button>

              {/* 4 5 6 × x² */}
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '4' })} className={btnNum}>
                4
              </button>
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '5' })} className={btnNum}>
                5
              </button>
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '6' })} className={btnNum}>
                6
              </button>
              <button type="button" onClick={() => dispatch({ type: 'operator', op: '*' })} className={btnOp}>
                ×
              </button>
              <button type="button" onClick={() => dispatch({ type: 'unary', op: 'sq' })} className={btnFn}>
                x²
              </button>

              {/* 1 2 3 - ( */}
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '1' })} className={btnNum}>
                1
              </button>
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '2' })} className={btnNum}>
                2
              </button>
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '3' })} className={btnNum}>
                3
              </button>
              <button type="button" onClick={() => dispatch({ type: 'operator', op: '-' })} className={btnOp}>
                −
              </button>
              <button type="button" onClick={() => dispatch({ type: 'openParen' })} className={btnFn}>
                (
              </button>

              {/* 0 . = + ) */}
              <button type="button" onClick={() => dispatch({ type: 'digit', value: '0' })} className={btnNum}>
                0
              </button>
              <button type="button" onClick={() => dispatch({ type: 'decimal' })} className={btnNum}>
                .
              </button>
              <button type="button" onClick={() => dispatch({ type: 'equals' })} className={btnEq}>
                =
              </button>
              <button type="button" onClick={() => dispatch({ type: 'operator', op: '+' })} className={btnOp}>
                +
              </button>
              <button type="button" onClick={() => dispatch({ type: 'closeParen' })} className={btnFn}>
                )
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="grid min-w-[460px] grid-cols-10 gap-1">
                {/* Row 1: ± MC MR MS M+ M- C Back CE % */}
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'negate' })} className={btnFn}>
                  ±
                </button>
                <button
                  type="button"
                  disabled={!state.hasMemory}
                  onClick={() => dispatch({ type: 'memory', op: 'MC' })}
                  className={btnMem(!state.hasMemory)}
                >
                  MC
                </button>
                <button
                  type="button"
                  disabled={!state.hasMemory}
                  onClick={() => dispatch({ type: 'memory', op: 'MR' })}
                  className={btnMem(!state.hasMemory)}
                >
                  MR
                </button>
                <button type="button" onClick={() => dispatch({ type: 'memory', op: 'MS' })} className={btnFn}>
                  MS
                </button>
                <button type="button" onClick={() => dispatch({ type: 'memory', op: 'M+' })} className={btnFn}>
                  M+
                </button>
                <button type="button" onClick={() => dispatch({ type: 'memory', op: 'M-' })} className={btnFn}>
                  M-
                </button>
                <button type="button" onClick={() => dispatch({ type: 'clear' })} className={btnDanger}>
                  C
                </button>
                <button type="button" onClick={() => dispatch({ type: 'backspace' })} className={btnDanger}>
                  Back
                </button>
                <button type="button" onClick={() => dispatch({ type: 'clearEntry' })} className={btnDanger}>
                  CE
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'percent' })} className={btnOp}>
                  %
                </button>

                {/* Row 2: √ ∛ x² x³ xʸ e 7 8 9 ÷ */}
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'sqrt' })} className={btnFn}>
                  √
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'cbrt' })} className={btnFn}>
                  ∛
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'sq' })} className={btnFn}>
                  x²
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'cube' })} className={btnFn}>
                  x³
                </button>
                <button type="button" onClick={() => dispatch({ type: 'operator', op: '^' })} className={btnFn}>
                  xʸ
                </button>
                <button type="button" onClick={() => dispatch({ type: 'constant', name: 'e' })} className={btnFn}>
                  e
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '7' })} className={btnNum}>
                  7
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '8' })} className={btnNum}>
                  8
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '9' })} className={btnNum}>
                  9
                </button>
                <button type="button" onClick={() => dispatch({ type: 'operator', op: '/' })} className={btnOp}>
                  ÷
                </button>

                {/* Row 3: π Exp ln log n! eˣ 4 5 6 × */}
                <button type="button" onClick={() => dispatch({ type: 'constant', name: 'pi' })} className={btnFn}>
                  π
                </button>
                <button type="button" onClick={() => dispatch({ type: 'exp' })} className={btnFn}>
                  Exp
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'ln' })} className={btnFn}>
                  ln
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'log' })} className={btnFn}>
                  log
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'fact' })} className={btnFn}>
                  n!
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'expE' })} className={btnFn}>
                  eˣ
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '4' })} className={btnNum}>
                  4
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '5' })} className={btnNum}>
                  5
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '6' })} className={btnNum}>
                  6
                </button>
                <button type="button" onClick={() => dispatch({ type: 'operator', op: '*' })} className={btnOp}>
                  ×
                </button>

                {/* Row 4: ( ) cos cosh tan tanh 1 2 3 - */}
                <button type="button" onClick={() => dispatch({ type: 'openParen' })} className={btnFn}>
                  (
                </button>
                <button type="button" onClick={() => dispatch({ type: 'closeParen' })} className={btnFn}>
                  )
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'cos' })} className={btnFn}>
                  {state.inverse ? 'cos⁻¹' : 'cos'}
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'cosh' })} className={btnFn}>
                  {state.inverse ? 'cosh⁻¹' : 'cosh'}
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'tan' })} className={btnFn}>
                  {state.inverse ? 'tan⁻¹' : 'tan'}
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'tanh' })} className={btnFn}>
                  {state.inverse ? 'tanh⁻¹' : 'tanh'}
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '1' })} className={btnNum}>
                  1
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '2' })} className={btnNum}>
                  2
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '3' })} className={btnNum}>
                  3
                </button>
                <button type="button" onClick={() => dispatch({ type: 'operator', op: '-' })} className={btnOp}>
                  −
                </button>

                {/* Row 5: Deg Rad Grad Inv sin sinh 0 . = + */}
                {(['deg', 'rad', 'grad'] as AngleMode[]).map(m => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={state.angleMode === m}
                    onClick={() => dispatch({ type: 'setAngleMode', mode: m })}
                    className={
                      state.angleMode === m
                        ? `${btnBase} border-shell bg-shell text-on-shell`
                        : btnFn
                    }
                  >
                    {m === 'deg' ? 'Deg' : m === 'rad' ? 'Rad' : 'Grad'}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={state.inverse}
                  onClick={() => dispatch({ type: 'toggleInverse' })}
                  className={
                    state.inverse
                      ? `${btnBase} border-shell bg-shell text-on-shell`
                      : btnFn
                  }
                >
                  Inv
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'sin' })} className={btnFn}>
                  {state.inverse ? 'sin⁻¹' : 'sin'}
                </button>
                <button type="button" onClick={() => dispatch({ type: 'unary', op: 'sinh' })} className={btnFn}>
                  {state.inverse ? 'sinh⁻¹' : 'sinh'}
                </button>
                <button type="button" onClick={() => dispatch({ type: 'digit', value: '0' })} className={btnNum}>
                  0
                </button>
                <button type="button" onClick={() => dispatch({ type: 'decimal' })} className={btnNum}>
                  .
                </button>
                <button type="button" onClick={() => dispatch({ type: 'equals' })} className={btnEq}>
                  =
                </button>
                <button type="button" onClick={() => dispatch({ type: 'operator', op: '+' })} className={btnOp}>
                  +
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
