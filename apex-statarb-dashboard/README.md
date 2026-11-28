# apex-statarb-dashboard

A real-time trading dashboard for statistical arbitrage that supports automated, manual, and AI-driven (Gemini) trading modes across multiple crypto pairs.

## Files
- `.gitignore`
- `index.html`
- `metadata.json`
- `package-lock.json`
- `package.json`
- `src\App.tsx`
- `src\components\ArchitectureModal.tsx`
- `src\components\Chart.tsx`
- `src\components\MetricCard.tsx`
- `src\components\TradeLog.tsx`
- `src\index.css`
- `src\lib\gemini.ts`
- `src\lib\simulator.ts`
- `src\main.tsx`
- `tsconfig.json`
- `vite.config.ts`

## Alenchos Audit
```json
{
  "src/lib/simulator.ts": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 4,
    "time_sec": 2.7,
    "purpose": "Simulates a statistical arbitrage trading environment by calculating lead-lag price relationships, z-scores, and PnL for various crypto pairs.",
    "notes": [
      "Score 65/100 | Complete the 'tick' function, wrap mathematical operations in validation checks (isFinite), and ensure the state update logic is atomic to prevent partial state application."
    ]
  },
  "src/App.tsx": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 4,
    "time_sec": 3.1,
    "purpose": "A real-time trading dashboard for statistical arbitrage that supports automated, manual, and AI-driven (Gemini) trading modes across multiple crypto pairs.",
    "notes": [
      "Score 65/100 | Complete the truncated JSX structure, implement a React Error Boundary, and add input validation for state values (e.g., check for NaN/Infinity) before rendering them in the UI."
    ]
  }
}
```
