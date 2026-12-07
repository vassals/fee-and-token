import assert from 'node:assert/strict';
import test from 'node:test';
import { batchCost, gasFee, modelRates, numberIn } from '../assets/math.js';

test('EVM units convert to native coin', () => {
  assert.deepEqual(gasFee(21000, 25), { coins: 0.000525, sats: null });
  assert.equal(gasFee(21000, 0).coins, 0);
});

test('Bitcoin fee rounds fractional satoshis up without binary float noise', () => {
  assert.deepEqual(gasFee(141, 7.5, true), { coins: 0.00001058, sats: 1058 });
  assert.equal(gasFee(100, 0.07, true).sats, 7);
});

test('blank, absent, negative and fractional counts do not pass validation', () => {
  for (const invalid of [null, undefined, '', ' ', -1, Infinity, NaN, true]) assert.equal(numberIn(invalid), null);
  assert.equal(gasFee(0, 5), null);
  assert.equal(gasFee(141.5, 5, true), null);
  assert.equal(gasFee(141, null, true), null);
  assert.equal(numberIn('0'), 0);
});

test('OpenRouter units convert to USD per million and dynamic rates are excluded', () => {
  assert.deepEqual(modelRates({ pricing: { prompt: '0.000002', completion: '0.000008' } }), { input: 2, output: 8, fixed: 0 });
  assert.deepEqual(modelRates({ pricing: { prompt: '0', completion: '0', request: '0' } }), { input: 0, output: 0, fixed: 0 });
  assert.equal(modelRates({ pricing: { prompt: '-1', completion: '-1' } }), null);
  assert.equal(modelRates({ pricing: { completion: '0' } }), null);
  assert.equal(modelRates({ pricing: { prompt: '0', completion: '0', request: '-1' } }), null);
});

test('batch totals add input, output and fixed request charges', () => {
  const result = batchCost(2000, 500, 1000, { input: 2, output: 8, fixed: 0.001 });
  assert.deepEqual([result.input, result.output], [0.004, 0.004]);
  assert.ok(Math.abs(result.total - 9) < 1e-12);
  assert.equal(batchCost(0, 0, 12, { input: 7, output: 3, fixed: 0 }).total, 0);
  assert.equal(batchCost(20, -1, 10, { input: 1, output: 2, fixed: 0 }), null);
});
