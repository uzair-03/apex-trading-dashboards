# whale-vs-retail-charts

This dashboard visualizes historical cryptocurrency order flow data to identify potential short squeeze opportunities by comparing whale money ratios against retail trader sentiment.

## Files
- `index.html`

## Alenchos Audit
```json
{
  "index.html": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 4,
    "time_sec": 3.09,
    "purpose": "This dashboard visualizes historical cryptocurrency order flow data to identify potential short squeeze opportunities by comparing whale money ratios against retail trader sentiment.",
    "notes": [
      "Score 45/100 | Complete the JavaScript implementation to include the `switchCoin` function, implement input sanitization for all data rendering, and add defensive checks (e.g., `if (val === 0) return;`) to prevent division-by-zero errors in SVG coordinate calculations."
    ]
  }
}
```
