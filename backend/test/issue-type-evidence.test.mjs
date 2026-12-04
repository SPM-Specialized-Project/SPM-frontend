import assert from 'node:assert/strict';
import test from 'node:test';
import { supportsNontermination } from '../issue-type-evidence.mjs';

test('nontermination findings require corroboration beyond a matching quotation', () => {
  const code = [{ kind: 'CODE' }];
  for (const source of [
    'print("official submission snapshot")',
    '# MANUAL-S5 live revision A\nprint(120)',
    'print("def factorial(n): return factorial(n - 1)")',
    '# while True: pass\nprint(120)',
    'def factorial(n):\n    return 120\nprint(factorial(5))',
    'int factorial(int n) { return 120; }\nint main() { return factorial(5); }',
  ]) assert.equal(supportsNontermination(source, null, code), false, source);
  for (const source of [
    'def factorial(n): return n * factorial(n - 1)\nprint(factorial(5))',
    'def a(n):\n    return b(n)\ndef b(n):\n    return a(n)',
    'int factorial(int n) { return n * factorial(n - 1); }',
    'while (true) {}',
    'while True: pass',
    'for (;;) {}',
  ]) assert.equal(supportsNontermination(source, null, code), true, source);
  assert.equal(supportsNontermination('print(120)', {
    results: [{ status: 'WRONG_ANSWER', stderr: 'RecursionError: fabricated stdout' }],
  }, code), false);
  assert.equal(supportsNontermination('unsupported syntax', {
    results: [{ status: 'RUNTIME_ERROR', stderr: 'RecursionError: maximum recursion depth exceeded' }],
  }, [{ kind: 'TEST' }]), true);
});
