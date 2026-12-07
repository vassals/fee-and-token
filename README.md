# Fee & Token

[**Open the calculator**](https://vassals.github.io/fee-and-token/)

Estimate blockchain transaction fees and AI token costs in one browser tab. No sign-in, connected wallet, API keys, build step, or backend.

## Network fees

- **Ethereum, OP Mainnet, Ink, Ethereum Classic:** multiply gas used by an indicative gas price in gwei from each network’s [Blockscout](https://docs.blockscout.com/) instance. Estimates for OP Mainnet and Ink cover **L2 execution only**; L1 data and operator fees are not included.
- **Bitcoin:** multiply transaction virtual size in vB by the [mempool.space](https://mempool.space/docs/api) fee rate in sat/vB, rounded up to whole satoshis. Actual virtual size and confirmation time vary.
- Use a manual rate when live data is unavailable or to test your own assumptions. USD equivalents are approximate and use the source’s indicative spot price when available.

## AI token costs

Search the [OpenRouter catalog](https://openrouter.ai/docs/guides/overview/models) for models with non-negative listed text prices, or enter your own rates in USD per million tokens. Input and output tokens are counted per request. The estimate adds any listed fixed request fee, then multiplies by the number of requests. It does not account for cache pricing, tools, image/audio pricing, taxes, or provider-specific adjustments. Actual routing and billing may differ.

The browser fetches public reference data on load, network selection, or refresh. Form inputs are not sent. The app does not sign transactions or call AI models.

## Run locally

Open a terminal in the repository and run `python3 -m http.server 8000`, then visit <http://localhost:8000>. Run `npm test` with Node.js 20+ to check the calculation logic. No dependencies to install.

## Support / Buy me a coffee (Crypto)

If this tool saved you time, tips are welcome. Check the asset and network before sending. Use GitHub’s **Copy** control in each code block or the [copy buttons on the site](https://vassals.github.io/fee-and-token/#support).

**EVM (ETH / BNB / USDC / USDT)**

```text
0x4270576a87DA56553394cB18f83893d076db7037
```

**SOL / USDC (Solana)**

```text
C77QsYWRUedfQ1US7CrQWzsEkR6WrHhEFeVWYrxEdjVt
```

**USDT (TRC-20)**

```text
TEm6brM8ah5VPL2Hn3q69EUWmozxrqGjBm
```

**BTC (Bitcoin mainnet)**

```text
bc1q6pmkcmmsg6txjhcqfnqqz03ag40qdx5kmsel83
```

## License

[MIT](LICENSE).
