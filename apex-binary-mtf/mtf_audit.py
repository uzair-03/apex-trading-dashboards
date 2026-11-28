import sys
import os
import math
import numpy as np
import urllib.request
import json

# Add scratch path
sys.path.append(r'C:\Users\mduza\.gemini\antigravity\scratch')
from apex_futures.core import solve_hurst, calculate_zscore

def fetch_binance(symbol, interval, limit=500):
    url = f"https://api.binance.com/api/v3/klines?symbol={symbol}&interval={interval}&limit={limit}"
    data = json.loads(urllib.request.urlopen(url).read().decode())
    return [float(k[4]) for k in data]

def run_mtf_audit(symbol="BTCUSDT"):
    print(f"\n--- APEX MTF AUDIT: {symbol} (Last 24 Hours) ---")
    
    # Fetch Data
    # 1h for Macro
    prices_1h = fetch_binance(symbol, "1h", 100)
    # 1m for Sniper
    prices_1m = fetch_binance(symbol, "1m", 1000)
    
    balance = 1000.0
    stake = 100.0
    payout = 0.60
    trades = []
    
    # We iterate through the 1m data and align with the corresponding 1h context
    # For simplicity in this audit, we'll use a sliding window
    for i in range(200, len(prices_1m) - 2):
        # Current Context
        # Map 1m index to 1h index (approx)
        # We'll just use the last available 1h context for each 1m tick
        # (In a real backtest we'd align timestamps, but this is a quick audit)
        
        # 1. Macro (1H Hurst) - recalculate every tick for audit
        # We'll use the last 50 hours of 1h data relative to this point if we had more,
        # but here we'll just use the current 1h window.
        h_1h = solve_hurst([math.log(p) for p in prices_1h[-50:]], window=24)
        
        macro_trend = "NONE"
        ma_1h = np.mean(prices_1h[-20:])
        # 2. Meso (Simulate 5m Hurst from 1m data)
        window_5m = prices_1m[i-25:i:5] # Sample every 5th tick to simulate 5m
        h_5m = solve_hurst([math.log(p) for p in window_5m], window=5) if len(window_5m) >= 10 else 0.5
        
        # 3. Micro Trigger (1m Z-Score)
        z, mu, sigma = calculate_zscore(prices_1m[i-20:i], window=20)
        
        if i % 100 == 0:
            print(f"Tick {i} | H_1H: {h_1h:.4f} | H_5M: {h_5m:.4f} | Z: {z:.2f}")

        if h_1h > 0.50: # Even more relaxed for debugging
            macro_trend = "BULLISH" if prices_1h[-1] > ma_1h else "BEARISH"
            
        meso_reverting = h_5m < 0.55
        
        # 4. Signal
        signal = None
        if macro_trend == "BULLISH" and meso_reverting and z < -1.5:
            signal = "CALL"
        elif macro_trend == "BEARISH" and meso_reverting and z > 1.5:
            signal = "PUT"
            
        if signal:
            # Check outcome 1 minute later
            entry = prices_1m[i]
            exit_p = prices_1m[i+1]
            win = (signal == "CALL" and exit_p > entry) or (signal == "PUT" and exit_p < entry)
            
            if win: balance += stake * payout
            else: balance -= stake
            
            trades.append({"win": win, "signal": signal})
            # Skip some ticks to avoid overlapping signals
            i += 5 

    if trades:
        wins = len([t for t in trades if t['win']])
        acc = (wins / len(trades)) * 100
        roi = ((balance - 1000.0) / 1000.0) * 100
        print(f"Total Trades: {len(trades)}")
        print(f"Accuracy:     {acc:.2f}%")
        print(f"Total ROI:    {roi:.2f}%")
        print(f"Final Balance: ${balance:.2f}")
    else:
        print("No signals detected in the last 24 hours (Hurst criteria too strict?).")

if __name__ == "__main__":
    run_mtf_audit()
