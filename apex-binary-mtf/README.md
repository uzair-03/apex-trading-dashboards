# apex-binary-mtf

A high-frequency trading dashboard designed to visualize multi-timeframe (MTF) market signals, Z-scores, and Hurst exponent metrics for binary options execution.

## Files
- `mtf_audit.py`
- `mtf_matrix_engine.py`
- `paper_ledger.json`
- `paper_trader.py`
- `process_scraped_prices.py`
- `run_live_analysis.py`
- `terminal_ui.html`
- `v9_engine.py`

## Alenchos Audit
```json
{
  "mtf_matrix_engine.py": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 1,
    "time_sec": 29.24,
    "notes": [
      "Score 95/100 | None"
    ]
  },
  "terminal_ui.html": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 5,
    "time_sec": 22.58,
    "purpose": "A high-frequency trading dashboard designed to visualize multi-timeframe (MTF) market signals, Z-scores, and Hurst exponent metrics for binary options execution.",
    "notes": [
      "Score 45/100 | Complete the document structure, implement a robust WebSocket manager with auto-reconnect and error-state handling, sanitize all dynamic text injections using textContent, and attach event listeners to action buttons with input validation for numerical calculations."
    ]
  },
  "paper_trader.py": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 4,
    "time_sec": 35.0,
    "notes": [
      "Score 85/100 | Remove hardcoded Windows-specific paths in favor of environment variables or relative paths. Add validation for input data lists (e.g., length checks) before passing them to the matrix engine to ensure robustness."
    ]
  }
}
```
