export type AngleMode = 'deg' | 'rad' | 'grad';

export type BinaryOperator = '+' | '-' | '*' | '/' | '^';

export type UnaryOp =
  | 'negate'
  | 'percent'
  | 'reciprocal'
  | 'sqrt'
  | 'cbrt'
  | 'sq'
  | 'cube'
  | 'expE'
  | 'ln'
  | 'log'
  | 'fact'
  | 'sin'
  | 'cos'
  | 'tan'
  | 'sinh'
  | 'cosh'
  | 'tanh';

export type MemoryOp = 'MC' | 'MR' | 'MS' | 'M+' | 'M-';

export type CalculatorAction =
  | { type: 'digit'; value: string }
  | { type: 'decimal' }
  | { type: 'exp' }
  | { type: 'operator'; op: BinaryOperator }
  | { type: 'openParen' }
  | { type: 'closeParen' }
  | { type: 'equals' }
  | { type: 'unary'; op: UnaryOp }
  | { type: 'constant'; name: 'pi' | 'e' }
  | { type: 'clear' }
  | { type: 'clearEntry' }
  | { type: 'backspace' }
  | { type: 'memory'; op: MemoryOp }
  | { type: 'setAngleMode'; mode: AngleMode }
  | { type: 'toggleInverse' }
  | { type: 'toggleDigitGrouping' };

export interface CalculatorState {
  display: string;
  tokens: string[];
  waitingForOperand: boolean;
  justEvaluated: boolean;
  memory: number;
  hasMemory: boolean;
  angleMode: AngleMode;
  inverse: boolean;
  digitGrouping: boolean;
}

export function createInitialCalculatorState(): CalculatorState {
  return {
    display: '0',
    tokens: [],
    waitingForOperand: false,
    justEvaluated: false,
    memory: 0,
    hasMemory: false,
    angleMode: 'deg',
    inverse: false,
    digitGrouping: false,
  };
}

const OPERATORS: Record<BinaryOperator, { prec: number; rightAssoc?: boolean }> = {
  '+': { prec: 1 },
  '-': { prec: 1 },
  '*': { prec: 2 },
  '/': { prec: 2 },
  '^': { prec: 3, rightAssoc: true },
};

function isBinaryOperator(token: string): token is BinaryOperator {
  return token === '+' || token === '-' || token === '*' || token === '/' || token === '^';
}

export function normalizeNumber(n: number): string {
  if (!Number.isFinite(n)) return 'Error';
  if (Object.is(n, -0) || Math.abs(n) === 0) return '0';
  const cleaned = Number(n.toPrecision(12));
  if (!Number.isFinite(cleaned)) return 'Error';
  return String(cleaned);
}

export function evaluateTokens(rawTokens: string[]): number {
  if (rawTokens.length === 0) return 0;

  // Auto-close any unclosed parentheses
  const tokens = [...rawTokens];
  let openCount = 0;
  for (const t of tokens) {
    if (t === '(') openCount++;
    else if (t === ')') openCount--;
  }
  while (openCount > 0) {
    tokens.push(')');
    openCount--;
  }

  // Shunting-yard to RPN
  const output: string[] = [];
  const opStack: string[] = [];

  for (const token of tokens) {
    if (token === '(') {
      opStack.push(token);
    } else if (token === ')') {
      while (opStack.length > 0 && opStack[opStack.length - 1] !== '(') {
        output.push(opStack.pop()!);
      }
      if (opStack[opStack.length - 1] === '(') {
        opStack.pop();
      }
    } else if (isBinaryOperator(token)) {
      const o1 = OPERATORS[token];
      while (opStack.length > 0) {
        const top = opStack[opStack.length - 1];
        if (!isBinaryOperator(top)) break;
        const o2 = OPERATORS[top];
        if ((!o1.rightAssoc && o1.prec <= o2.prec) || (o1.rightAssoc && o1.prec < o2.prec)) {
          output.push(opStack.pop()!);
        } else {
          break;
        }
      }
      opStack.push(token);
    } else {
      output.push(token);
    }
  }

  while (opStack.length > 0) {
    const top = opStack.pop()!;
    if (top !== '(' && top !== ')') output.push(top);
  }

  // Evaluate RPN
  const stack: number[] = [];
  for (const token of output) {
    if (isBinaryOperator(token)) {
      if (stack.length < 2) return Number.NaN;
      const b = stack.pop()!;
      const a = stack.pop()!;
      switch (token) {
        case '+':
          stack.push(a + b);
          break;
        case '-':
          stack.push(a - b);
          break;
        case '*':
          stack.push(a * b);
          break;
        case '/':
          if (b === 0) return Number.NaN;
          stack.push(a / b);
          break;
        case '^':
          stack.push(Math.pow(a, b));
          break;
      }
    } else {
      const parsed = Number(token);
      if (Number.isNaN(parsed)) return Number.NaN;
      stack.push(parsed);
    }
  }

  return stack.length === 1 ? stack[0] : Number.NaN;
}

function toRadians(value: number, mode: AngleMode): number {
  if (mode === 'deg') return (value * Math.PI) / 180;
  if (mode === 'grad') return (value * Math.PI) / 200;
  return value;
}

function fromRadians(rad: number, mode: AngleMode): number {
  if (mode === 'deg') return (rad * 180) / Math.PI;
  if (mode === 'grad') return (rad * 200) / Math.PI;
  return rad;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) return Number.NaN;
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

function applyUnary(value: number, op: UnaryOp, angleMode: AngleMode, inverse: boolean): number {
  switch (op) {
    case 'negate':
      return -value;
    case 'percent':
      return value / 100;
    case 'reciprocal':
      return value === 0 ? Number.NaN : 1 / value;
    case 'sqrt':
      return value < 0 ? Number.NaN : Math.sqrt(value);
    case 'cbrt':
      return Math.cbrt(value);
    case 'sq':
      return value * value;
    case 'cube':
      return value * value * value;
    case 'expE':
      return Math.exp(value);
    case 'ln':
      return value <= 0 ? Number.NaN : Math.log(value);
    case 'log':
      return value <= 0 ? Number.NaN : Math.log10(value);
    case 'fact':
      return factorial(value);
    case 'sin':
      return inverse ? fromRadians(Math.asin(value), angleMode) : Math.sin(toRadians(value, angleMode));
    case 'cos':
      return inverse ? fromRadians(Math.acos(value), angleMode) : Math.cos(toRadians(value, angleMode));
    case 'tan':
      return inverse ? fromRadians(Math.atan(value), angleMode) : Math.tan(toRadians(value, angleMode));
    case 'sinh':
      return inverse ? Math.asinh(value) : Math.sinh(value);
    case 'cosh':
      return inverse ? Math.acosh(value) : Math.cosh(value);
    case 'tanh':
      return inverse ? Math.atanh(value) : Math.tanh(value);
  }
}

export function applyCalculatorAction(
  state: CalculatorState,
  action: CalculatorAction
): CalculatorState {
  if (action.type === 'clear') {
    return {
      ...state,
      display: '0',
      tokens: [],
      waitingForOperand: false,
      justEvaluated: false,
    };
  }

  if (action.type === 'clearEntry') {
    return {
      ...state,
      display: '0',
      waitingForOperand: false,
      justEvaluated: false,
    };
  }

  if (action.type === 'setAngleMode') {
    return { ...state, angleMode: action.mode };
  }

  if (action.type === 'toggleInverse') {
    return { ...state, inverse: !state.inverse };
  }

  if (action.type === 'toggleDigitGrouping') {
    return { ...state, digitGrouping: !state.digitGrouping };
  }

  // Recover from Error state on any fresh input
  const base: CalculatorState =
    state.display === 'Error'
      ? { ...state, display: '0', tokens: [], waitingForOperand: false, justEvaluated: false }
      : state;

  switch (action.type) {
    case 'digit': {
      const d = action.value;
      if (base.justEvaluated) {
        return {
          ...base,
          display: d,
          tokens: [],
          waitingForOperand: false,
          justEvaluated: false,
        };
      }
      if (base.waitingForOperand) {
        return {
          ...base,
          display: d,
          waitingForOperand: false,
        };
      }
      const nextDisplay = base.display === '0' ? d : base.display + d;
      return { ...base, display: nextDisplay };
    }

    case 'decimal': {
      if (base.justEvaluated) {
        return {
          ...base,
          display: '0.',
          tokens: [],
          waitingForOperand: false,
          justEvaluated: false,
        };
      }
      if (base.waitingForOperand) {
        return { ...base, display: '0.', waitingForOperand: false };
      }
      if (base.display.includes('.') || base.display.includes('e')) {
        return base;
      }
      return { ...base, display: `${base.display}.` };
    }

    case 'exp': {
      if (base.display.includes('e')) return base;
      if (base.justEvaluated || base.waitingForOperand) {
        return {
          ...base,
          display: '1e+',
          tokens: base.justEvaluated ? [] : base.tokens,
          waitingForOperand: false,
          justEvaluated: false,
        };
      }
      return { ...base, display: `${base.display}e+` };
    }

    case 'backspace': {
      if (base.waitingForOperand || base.justEvaluated) return base;
      if (base.display.endsWith('e+') || base.display.endsWith('e-')) {
        return { ...base, display: base.display.slice(0, -2) || '0' };
      }
      const next = base.display.slice(0, -1);
      return { ...base, display: next === '' || next === '-' ? '0' : next };
    }

    case 'constant': {
      const val = normalizeNumber(action.name === 'pi' ? Math.PI : Math.E);
      return {
        ...base,
        display: val,
        tokens: base.justEvaluated ? [] : base.tokens,
        waitingForOperand: false,
        justEvaluated: false,
      };
    }

    case 'openParen': {
      const nextTokens = base.justEvaluated ? [] : [...base.tokens];
      const last = nextTokens[nextTokens.length - 1];
      if (!base.waitingForOperand && !base.justEvaluated && base.display !== '0') {
        nextTokens.push(base.display, '*');
      } else if (last === ')') {
        nextTokens.push('*');
      }
      nextTokens.push('(');
      return {
        ...base,
        tokens: nextTokens,
        display: '0',
        waitingForOperand: true,
        justEvaluated: false,
      };
    }

    case 'closeParen': {
      const openCount = base.tokens.filter(t => t === '(').length;
      const closeCount = base.tokens.filter(t => t === ')').length;
      if (openCount <= closeCount) return base;

      const nextTokens = [...base.tokens];
      const last = nextTokens[nextTokens.length - 1];
      if (last !== ')') {
        nextTokens.push(base.display);
      }
      nextTokens.push(')');
      return {
        ...base,
        tokens: nextTokens,
        waitingForOperand: true,
        justEvaluated: false,
      };
    }

    case 'operator': {
      // Allow toggling sign right after `e+` -> `e-`
      if (action.op === '-' && base.display.endsWith('e+')) {
        return { ...base, display: `${base.display.slice(0, -1)}-` };
      }
      const nextTokens = base.justEvaluated ? [base.display] : [...base.tokens];
      const last = nextTokens[nextTokens.length - 1];
      if (base.waitingForOperand && last && isBinaryOperator(last)) {
        nextTokens[nextTokens.length - 1] = action.op;
      } else {
        if (!base.justEvaluated && last !== ')') {
          nextTokens.push(base.display);
        }
        nextTokens.push(action.op);
      }
      return {
        ...base,
        tokens: nextTokens,
        waitingForOperand: true,
        justEvaluated: false,
      };
    }

    case 'unary': {
      if (action.op === 'negate' && base.display.endsWith('e+')) {
        return { ...base, display: `${base.display.slice(0, -1)}-` };
      }
      if (action.op === 'negate' && base.display.endsWith('e-')) {
        return { ...base, display: `${base.display.slice(0, -1)}+` };
      }
      const current = Number(base.display);
      if (Number.isNaN(current)) return { ...base, display: 'Error' };
      const result = applyUnary(current, action.op, base.angleMode, base.inverse);
      const formatted = normalizeNumber(result);
      return {
        ...base,
        display: formatted,
        waitingForOperand: false,
        justEvaluated: false,
      };
    }

    case 'equals': {
      const nextTokens = [...base.tokens];
      const last = nextTokens[nextTokens.length - 1];
      if (nextTokens.length === 0) {
        return { ...base, justEvaluated: true };
      }
      if (!base.waitingForOperand || (last && isBinaryOperator(last))) {
        nextTokens.push(base.display);
      }
      const result = evaluateTokens(nextTokens);
      return {
        ...base,
        display: normalizeNumber(result),
        tokens: [],
        waitingForOperand: false,
        justEvaluated: true,
      };
    }

    case 'memory': {
      const current = Number(base.display);
      if (Number.isNaN(current)) return base;
      switch (action.op) {
        case 'MC':
          return { ...base, memory: 0, hasMemory: false };
        case 'MR':
          return base.hasMemory
            ? {
                ...base,
                display: normalizeNumber(base.memory),
                waitingForOperand: false,
                justEvaluated: false,
              }
            : base;
        case 'MS':
          return { ...base, memory: current, hasMemory: true, waitingForOperand: true };
        case 'M+':
          return {
            ...base,
            memory: base.memory + current,
            hasMemory: true,
            waitingForOperand: true,
          };
        case 'M-':
          return {
            ...base,
            memory: base.memory - current,
            hasMemory: true,
            waitingForOperand: true,
          };
      }
    }
  }
}

export function formatCalculatorDisplay(display: string, digitGrouping: boolean): string {
  if (!digitGrouping || display === 'Error' || display.includes('e') || display.includes('E')) {
    return display;
  }
  const negative = display.startsWith('-');
  const unsigned = negative ? display.slice(1) : display;
  const [intPart, decPart] = unsigned.split('.');
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const prefix = negative ? '-' : '';
  return decPart !== undefined ? `${prefix}${groupedInt}.${decPart}` : `${prefix}${groupedInt}`;
}

export function formatExpressionPreview(tokens: string[]): string {
  if (tokens.length === 0) return '';
  return tokens
    .map(t => (t === '*' ? '×' : t === '/' ? '÷' : t === '-' ? '−' : t))
    .join(' ');
}
