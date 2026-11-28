# standalone-terminals/sniper-alarm

A real-time cryptocurrency dashboard that monitors BTC and four altcoins via Binance WebSockets to trigger visual and audio alerts during high-volatility market events.

## Files
- `SNIPER_ALARM.html`

## Alenchos Audit
```json
{
  "SNIPER_ALARM.html": {
    "passed": false,
    "cycles": 1,
    "flaws_eliminated": 5,
    "time_sec": 2.81,
    "purpose": "A real-time cryptocurrency dashboard that monitors BTC and four altcoins via Binance WebSockets to trigger visual and audio alerts during high-volatility market events.",
    "notes": [
      "Score 45/100 | Complete the script block to include proper WebSocket 'onclose' reconnection logic, validate 'data.c' before parsing to avoid NaN, and implement the missing logic for calculating 5m price movements and triggering the global alert."
    ]
  }
}
```
