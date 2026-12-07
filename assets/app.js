import { batchCost, gasFee, modelRates, numberIn } from './math.js';

const $ = (id) => document.getElementById(id);
const set = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
const hide = (id, hidden) => { $(id).hidden = hidden; };
const read = (id) => {
  const field = $(id);
  return field.validity.valid ? numberIn(field.valueAsNumber) : null;
};
const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 10 });
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6 });
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const amount = (value) => value > 0 && value < 1e-10 ? value.toExponential(2) : num.format(value);
const money = (value) => value > 0 && value < 0.000001 ? '< $0.000001' : dollars.format(value);
const time = (value) => `${clock.format(value)} UTC`;

const networks = {
  ethereum: { coin: 'ETH', stats: 'https://eth.blockscout.com/api/v2/stats' },
  optimism: { coin: 'ETH', stats: 'https://optimism.blockscout.com/api/v2/stats', rollup: true },
  ink: { coin: 'ETH', stats: 'https://explorer.inkonchain.com/api/v2/stats', rollup: true },
  classic: { coin: 'ETC', stats: 'https://etc.blockscout.com/api/v2/stats' },
  bitcoin: { coin: 'BTC', stats: 'https://mempool.space/api/v1/fees/recommended', bitcoin: true },
};
const btcPrice = 'https://mempool.space/api/v1/prices';
const catalog = 'https://openrouter.ai/api/v1/models?sort=most-popular';
const chain = () => networks[$('network').value];
const gasManual = () => $('gas-mode').value === 'manual';
const aiManual = () => $('ai-mode').value === 'manual';
const tiers = ['slow', 'average', 'fast'];

async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(9000), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

let quote = null;
let gasID = 0;
let gasLoading = false;
let gasError = false;

async function getQuote(network) {
  const price = network.bitcoin ? json(btcPrice).catch(() => null) : null;
  const raw = await json(network.stats);
  const rates = Object.fromEntries(tiers.map((tier, i) => [tier, numberIn(network.bitcoin ?
    raw[['hourFee', 'halfHourFee', 'fastestFee'][i]] : raw?.gas_prices?.[tier])]));
  if (Object.values(rates).every((rate) => rate === null)) throw new Error('Fee rates missing');
  const priceData = await price;
  return {
    rates,
    usd: numberIn(network.bitcoin ? priceData?.USD : raw.coin_price, { min: 0.0000000001 }),
    sourceTime: Date.parse(raw.gas_price_updated_at ?? '') || null,
    fetched: Date.now(),
  };
}

async function refreshGas() {
  const id = ++gasID;
  const network = chain();
  gasLoading = true;
  gasError = false;
  renderGas();
  try {
    const next = await getQuote(network);
    if (id === gasID) quote = next;
  } catch {
    if (id === gasID) gasError = true;
  } finally {
    if (id === gasID) {
      gasLoading = false;
      renderGas();
    }
  }
}

function renderGas() {
  const network = chain();
  const manual = gasManual();
  const unit = network.bitcoin ? 'sat/vB' : 'gwei';
  const rate = manual ? read('manual-gas') : quote?.rates[$('tier').value] ?? null;
  const spot = manual ? read('manual-usd') : quote?.usd ?? null;
  const size = read('size');
  const fee = gasFee(size, rate, network.bitcoin);
  const suffix = network.rollup ? ' (execution only)' : '';
  hide('tier-field', manual);
  hide('manual-gas-field', !manual);
  hide('manual-usd-field', !manual);
  $('gas-refresh').disabled = manual || gasLoading;
  set('size-label', network.bitcoin ? 'Virtual size (vB)' : 'Gas used');
  set('price-label', `Fee rate (${unit})`);
  set('usd-label', `USD per ${network.coin} (optional)`);
  set('network-note', network.bitcoin ? 'Virtual size depends on inputs, outputs and script type. The starting value is an editable example.' :
    network.rollup ? 'L2 execution only. Excludes L1 data fees and any operator fee.' :
    '21,000 is typical for a plain native transfer. Token transfers and contracts usually need more gas.');
  set('gas-total', fee ? `${amount(fee.coins)} ${network.coin}` : '—');
  set('gas-detail', fee ? [spot === null ? 'USD unavailable' : `≈ ${money(fee.coins * spot)}`, `${amount(rate)} ${unit}${suffix}`, ...(network.bitcoin ? [`${amount(fee.sats)} sats`] : [])].join(' · ') :
    size === null ? 'Enter a whole transaction size greater than zero.' : manual ? 'Enter a non-negative fee rate.' : quote ? 'No quote for this speed. Choose another speed or enter a manual rate.' : gasError ? 'Live fee rates unavailable. Use a manual rate or try again.' : 'Waiting for rates…');
  const stamp = quote?.sourceTime ? `Source updated ${time(quote.sourceTime)}` : quote ? `Fetched ${time(quote.fetched)}` : '';
  const stale = quote?.sourceTime && Date.now() - quote.sourceTime > 300_000;
  set('gas-status', manual ? 'Manual rate · no live pricing used' :
    gasLoading ? (quote ? `Refreshing · previous quote: ${stamp}` : 'Loading live fee rates…') :
    gasError ? (quote ? `Refresh failed · previous quote: ${stamp}` : 'Could not reach the fee source.') :
    quote ? `${stale ? 'Source quote may be stale · ' : ''}${stamp}` : 'Waiting for rates…');
}

let models = [];
let modelsAt = 0;
let aiLoading = false;
let aiError = false;

function showModels() {
  const selector = $('model');
  const selected = selector.value;
  const query = $('model-search').value.trim().toLowerCase();
  const shown = models.filter((model) => model.search.includes(query));
  if (!shown.length) {
    const option = new Option(models.length ? 'No matching models' : aiError ? 'Catalog unavailable' : 'Loading models…', '');
    selector.replaceChildren(option);
    selector.disabled = true;
    return;
  }
  const options = document.createDocumentFragment();
  for (const model of shown) options.append(new Option(model.label, model.id));
  selector.replaceChildren(options);
  if (shown.some((model) => model.id === selected)) selector.value = selected;
  selector.disabled = false;
}

async function refreshAI() {
  if (aiLoading) return;
  aiLoading = true;
  aiError = false;
  renderAI();
  try {
    const data = await json(catalog);
    if (!Array.isArray(data.data)) throw new Error('Catalog missing');
    const seen = new Set();
    const next = [];
    for (const item of data.data) {
      const rates = modelRates(item);
      if (!rates || typeof item.id !== 'string' || !item.id || seen.has(item.id)) continue;
      const label = typeof item.name === 'string' && item.name ? item.name : item.id;
      next.push({ id: item.id, label, rates, search: `${label} ${item.id}`.toLowerCase() });
      seen.add(item.id);
    }
    if (!next.length) throw new Error('No usable rates');
    models = next;
    modelsAt = Date.now();
  } catch {
    aiError = true;
  } finally {
    aiLoading = false;
    showModels();
    renderAI();
  }
}

function renderAI() {
  const manual = aiManual();
  for (const id of ['input-price-field', 'output-price-field', 'request-price-field']) hide(id, !manual);
  for (const id of ['search-field', 'model-field']) hide(id, manual);
  $('ai-refresh').disabled = manual || aiLoading;
  const rates = manual ? { input: read('input-price'), output: read('output-price'), fixed: !($('request-price').validity.badInput) && $('request-price').value === '' ? 0 : read('request-price') } :
    models.find((model) => model.id === $('model').value)?.rates;
  const tokensIn = read('input-tokens');
  const tokensOut = read('output-tokens');
  const requests = read('requests');
  const selection = rates && !Object.values(rates).includes(null);
  const result = batchCost(tokensIn, tokensOut, requests, rates);
  set('ai-rates', `${selection ? `$${amount(rates.input)} input / $${amount(rates.output)} output per 1M tokens${rates.fixed ? ` + $${amount(rates.fixed)} per request` : ''}. ` : ''}Text estimates exclude cache pricing, tools, taxes and other provider adjustments.`);
  set('ai-total', result ? money(result.total) : '—');
  set('ai-detail', result ? `${money(result.perRequest)} per request · ${amount(requests)} ${requests === 1 ? 'request' : 'requests'}` :
    [tokensIn, tokensOut, requests].includes(null) ? 'Enter valid whole token and request counts.' : manual ? 'Enter non-negative rates for input and output.' : models.length ? 'Choose a matching model.' : aiError ? 'Catalog unavailable. Try manual rates or refresh.' : 'Waiting for rates…');
  set('ai-status', manual ? 'Manual rates · no live pricing used' :
    aiLoading ? (modelsAt ? `Refreshing · previous catalog: ${time(modelsAt)}` : 'Loading OpenRouter catalog…') :
    aiError ? (modelsAt ? `Refresh failed · previous catalog: ${time(modelsAt)}` : 'Could not reach OpenRouter.') :
    modelsAt ? `${amount(models.length)} models · fetched ${time(modelsAt)}` : 'Waiting for rates…');
}

$('network').addEventListener('change', () => {
  quote = null;
  gasID++;
  gasLoading = false;
  gasError = false;
  $('size').value = chain().bitcoin ? 141 : 21000;
  $('manual-gas').value = '';
  $('manual-usd').value = '';
  if (gasManual()) renderGas(); else void refreshGas();
});
$('gas-mode').addEventListener('change', () => {
  if (!gasManual() && !quote && !gasLoading) void refreshGas(); else renderGas();
});
for (const id of ['size', 'manual-gas', 'manual-usd']) $(id).addEventListener('input', renderGas);
$('tier').addEventListener('change', renderGas);
$('gas-refresh').addEventListener('click', refreshGas);
$('ai-mode').addEventListener('change', renderAI);
$('model').addEventListener('change', renderAI);
$('model-search').addEventListener('input', () => { showModels(); renderAI(); });
for (const id of ['input-price', 'output-price', 'request-price', 'input-tokens', 'output-tokens', 'requests']) $(id).addEventListener('input', renderAI);
$('ai-refresh').addEventListener('click', refreshAI);

for (const button of document.querySelectorAll('.wallets button')) {
  button.addEventListener('click', async () => {
    const code = button.closest('li').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      set('copy-status', `${button.getAttribute('aria-label').slice(5)} copied.`);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      set('copy-status', 'Clipboard not available. Copy the selected address manually.');
    }
  });
}

void refreshGas();
void refreshAI();
