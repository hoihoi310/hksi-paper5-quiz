import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCalculatorAction,
  createInitialCalculatorState,
  formatCalculatorDisplay,
  type CalculatorAction,
  type CalculatorState,
} from '../src/lib/calculator-engine';

function runActions(actions: CalculatorAction[], initial?: CalculatorState): CalculatorState {
  return actions.reduce(
    (state, action) => applyCalculatorAction(state, action),
    initial ?? createInitialCalculatorState()
  );
}

test('Calculator: operator precedence and parentheses', () => {
  // 2 + 3 * 4 = 14
  const s1 = runActions([
    { type: 'digit', value: '2' },
    { type: 'operator', op: '+' },
    { type: 'digit', value: '3' },
    { type: 'operator', op: '*' },
    { type: 'digit', value: '4' },
    { type: 'equals' },
  ]);
  assert.equal(s1.display, '14');

  // (2 + 3) * 4 = 20
  const s2 = runActions([
    { type: 'openParen' },
    { type: 'digit', value: '2' },
    { type: 'operator', op: '+' },
    { type: 'digit', value: '3' },
    { type: 'closeParen' },
    { type: 'operator', op: '*' },
    { type: 'digit', value: '4' },
    { type: 'equals' },
  ]);
  assert.equal(s2.display, '20');
});

test('Calculator: floating point cleanup (0.1 + 0.2 = 0.3)', () => {
  const s = runActions([
    { type: 'digit', value: '0' },
    { type: 'decimal' },
    { type: 'digit', value: '1' },
    { type: 'operator', op: '+' },
    { type: 'digit', value: '0' },
    { type: 'decimal' },
    { type: 'digit', value: '2' },
    { type: 'equals' },
  ]);
  assert.equal(s.display, '0.3');
});

test('Calculator: scientific functions (sqrt, cbrt, power, factorial, ln, log)', () => {
  const sqrtRes = runActions([
    { type: 'digit', value: '9' },
    { type: 'unary', op: 'sqrt' },
  ]);
  assert.equal(sqrtRes.display, '3');

  const cbrtRes = runActions([
    { type: 'digit', value: '2' },
    { type: 'digit', value: '7' },
    { type: 'unary', op: 'cbrt' },
  ]);
  assert.equal(cbrtRes.display, '3');

  const powRes = runActions([
    { type: 'digit', value: '2' },
    { type: 'operator', op: '^' },
    { type: 'digit', value: '1' },
    { type: 'digit', value: '0' },
    { type: 'equals' },
  ]);
  assert.equal(powRes.display, '1024');

  const factRes = runActions([
    { type: 'digit', value: '5' },
    { type: 'unary', op: 'fact' },
  ]);
  assert.equal(factRes.display, '120');

  const lnRes = runActions([
    { type: 'constant', name: 'e' },
    { type: 'unary', op: 'ln' },
  ]);
  assert.equal(lnRes.display, '1');

  const logRes = runActions([
    { type: 'digit', value: '1' },
    { type: 'digit', value: '0' },
    { type: 'digit', value: '0' },
    { type: 'unary', op: 'log' },
  ]);
  assert.equal(logRes.display, '2');
});

test('Calculator: angle modes (Deg/Rad) and Inv trig', () => {
  const sin30 = runActions([
    { type: 'digit', value: '3' },
    { type: 'digit', value: '0' },
    { type: 'unary', op: 'sin' },
  ]);
  assert.equal(sin30.display, '0.5');

  const asinHalf = runActions([
    { type: 'toggleInverse' },
    { type: 'digit', value: '0' },
    { type: 'decimal' },
    { type: 'digit', value: '5' },
    { type: 'unary', op: 'sin' },
  ]);
  assert.equal(asinHalf.display, '30');

  const cosPi = runActions([
    { type: 'setAngleMode', mode: 'rad' },
    { type: 'constant', name: 'pi' },
    { type: 'unary', op: 'cos' },
  ]);
  assert.equal(cosPi.display, '-1');
});

test('Calculator: memory operations (MS, M+, M-, MR, MC)', () => {
  const s = runActions([
    { type: 'digit', value: '5' },
    { type: 'digit', value: '0' },
    { type: 'memory', op: 'MS' },
    { type: 'digit', value: '1' },
    { type: 'digit', value: '0' },
    { type: 'memory', op: 'M+' },
    { type: 'digit', value: '5' },
    { type: 'memory', op: 'M-' },
    { type: 'clearEntry' },
    { type: 'memory', op: 'MR' },
  ]);
  assert.equal(s.display, '55');
  assert.equal(s.hasMemory, true);

  const cleared = applyCalculatorAction(s, { type: 'memory', op: 'MC' });
  assert.equal(cleared.hasMemory, false);
  assert.equal(cleared.memory, 0);
});

test('Calculator: digit grouping and division-by-zero recovery', () => {
  assert.equal(formatCalculatorDisplay('1234567.89', true), '1,234,567.89');
  assert.equal(formatCalculatorDisplay('-1000000', true), '-1,000,000');
  assert.equal(formatCalculatorDisplay('1234567.89', false), '1234567.89');

  const errState = runActions([
    { type: 'digit', value: '8' },
    { type: 'operator', op: '/' },
    { type: 'digit', value: '0' },
    { type: 'equals' },
  ]);
  assert.equal(errState.display, 'Error');

  const recovered = applyCalculatorAction(errState, { type: 'digit', value: '7' });
  assert.equal(recovered.display, '7');
});
