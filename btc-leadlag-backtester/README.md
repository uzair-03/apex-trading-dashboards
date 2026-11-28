# btc-leadlag-backtester

A UI dashboard for backtesting Bitcoin lead-lag trading strategies against various altcoins to analyze binary trade accuracy and ROI.

## Files
- `backtest.js`
- `index.html`
- `sweep.js`
- `test_90days.js`

## Alenchos Audit
```json
{
  "backtest.js": {
    "passed": true,
    "cycles": 1,
    "flaws_eliminated": 4,
    "time_sec": 8.8,
    "purpose": "This script performs a lead-lag backtest by calculating cross-correlation between BTC and altcoin returns to simulate momentum-based trading strategies.",
    "notes": [
      "Score 65/100 | Add a safety check in crossCorrelation to ensure the denominator is greater than Number.EPSILON before division. Additionally, sanitize the 'symbol' input against a whitelist of allowed tickers to prevent URL injection."
    ]
  },
  "index.html": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 4,
    "time_sec": 8.49,
    "purpose": "A UI dashboard for backtesting Bitcoin lead-lag trading strategies against various altcoins to analyze binary trade accuracy and ROI.",
    "notes": [
      "Score 45/100 | Complete the HTML document, implement a robust JavaScript controller with input sanitization (to prevent NaN/Infinity errors), and add event listeners to the UI controls to handle the backtesting logic."
    ]
  }
}
```
