const MILLION = 1_000_000;
export const SATS_PER_BTC = 100_000_000;

export function numberIn(value, { min = 0, max = Infinity, integer = false } = {}) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max &&
    (!integer || Number.isSafeInteger(parsed)) ? parsed : null;
}

export function gasFee(size, rate, bitcoin = false) {
  if (numberIn(size, { min: 1, integer: true }) === null || numberIn(rate) === null) return null;
  const raw = size * rate;
  const nearest = Math.round(raw);
  const sats = bitcoin ? (nearest > 0 && Math.abs(raw - nearest) <= Number.EPSILON * raw ? nearest : Math.ceil(raw)) : null;
  const coins = bitcoin ? sats / SATS_PER_BTC : size * rate / 1e9;
  return { coins, sats };
}

export function modelRates(model) {
  const input = numberIn(model?.pricing?.prompt);
  const output = numberIn(model?.pricing?.completion);
  const fixed = model?.pricing?.request == null ? 0 : numberIn(model.pricing.request);
  return [input, output, fixed].includes(null) ? null : { input: input * MILLION, output: output * MILLION, fixed };
}

export function batchCost(inputTokens, outputTokens, requests, rates) {
  if (!rates || numberIn(inputTokens, { integer: true }) === null ||
    numberIn(outputTokens, { integer: true }) === null ||
    numberIn(requests, { min: 1, integer: true }) === null ||
    [rates.input, rates.output, rates.fixed].some(rate => numberIn(rate) === null)) return null;
  const input = inputTokens * rates.input / MILLION;
  const output = outputTokens * rates.output / MILLION;
  const perRequest = input + output + rates.fixed;
  return { input, output, perRequest, total: perRequest * requests };
}
