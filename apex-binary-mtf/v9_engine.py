import urllib.request
import json
import math
import numpy as np
import pandas as pd
from datetime import datetime
from apex_futures.core import solve_hurst, calculate_zscore

# ============================================================
# DATA ACQUISITION (HISTORICAL)
# ============================================================
def fetch_historical_binance(symbol, days=90):
    endTime = int(datetime.now().timestamp() * 1000)
    candles_needed = days * 24
    all_k = []
    
    print(f"Fetching {days} days of 1H data for {symbol}...")
    while len(all_k) < candles_needed:
        url = f"https://api.binance.com/api/v3/klines?symbol={symbol}&interval=1h&limit=1000&endTime={endTime}"
        req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
        res = json.loads(urllib.request.urlopen(req).read().decode())
        if not res: break
        all_k = res + all_k
        endTime = int(res[0][0]) - 1
        
    all_k = all_k[-candles_needed:]
    return [float(k[4]) for k in all_k]

# ============================================================
# V9 BINARY TREND ENGINE
# ============================================================
def run_v9_backtest(prices, payout=0.80, stake_pct=0.02):
    print("Initializing V9 Binary Trend Engine Backtest...")
    
    account_balance = 10000.0
    initial_balance = account_balance
    trades = []
    
    # Need at least 48 (Hurst window) + 20 (MA window)
    start_idx = 72 
    
    for i in range(start_idx, len(prices) - 1):
        window = prices[i-48:i]
        
        # 1. Apex Hurst Filter
        # For Trend Continuation, we use log-prices to find persistent momentum
        log_window = [math.log(p) for p in window]
        h_val = solve_hurst(log_window, window=24)
        
        if h_val >= 0.65:
            # 2. Directional Logic (MA 20)
            ma20 = np.mean(prices[i-20:i])
            current_price = prices[i]
            
            # 3. Pullback Trigger (Z-Score)
            z, mu, sigma = calculate_zscore(prices[i-20:i], window=20)
            
            signal = None
            if current_price > ma20 and z < -1.0:
                signal = "CALL"
            elif current_price < ma20 and z > 1.0:
                signal = "PUT"
            
            if signal:
                # 4. Binary Execution
                stake = account_balance * stake_pct
                entry_price = prices[i]
                exit_price = prices[i+1] # 1 Hour later
                
                win = False
                if signal == "CALL" and exit_price > entry_price: win = True
                if signal == "PUT" and exit_price < entry_price: win = True
                
                if win:
                    profit = stake * payout
                    account_balance += profit
                else:
                    account_balance -= stake
                
                trades.append({
                    "signal": signal,
                    "win": win,
                    "h": h_val,
                    "z": z,
                    "balance": account_balance
                })

    # Results
    if not trades:
        print("No V9 trades triggered in this period (Hurst threshold too high?).")
        return None
    
    wins = [t for t in trades if t['win']]
    accuracy = len(wins) / len(trades) * 100
    total_roi = ((account_balance - initial_balance) / initial_balance) * 100
    
    print("\n" + "="*40)
    print("V9 BINARY TREND ENGINE RESULTS (HISTORICAL)")
    print("="*40)
    print(f"Total Trades:    {len(trades)}")
    print(f"Accuracy Rate:   {accuracy:.2f}%")
    print(f"Final Balance:   ${account_balance:.2f}")
    print(f"Total ROI:       {total_roi:.2f}%")
    print(f"Break-even Req:  55.56% (at 80% Payout)")
    print("="*40)
    
    return {
        "accuracy": accuracy,
        "roi": total_roi,
        "trades": len(trades)
    }

if __name__ == "__main__":
    assets = ["BTCUSDT", "SOLUSDT", "ETHUSDT"]
    for asset in assets:
        data = fetch_historical_binance(asset, days=90)
        # Try a slightly more realistic threshold for 1H crypto trends
        print(f"\nScanning {asset} for V9 Trend Signals (Threshold H >= 0.60)...")
        
        # Modified threshold within the function call logic if possible, 
        # but let's just update the function itself to be more flexible.
        def run_v9_flexible(prices, h_thresh=0.50):
            print(f"Initializing V9 ({asset}) with H >= {h_thresh}...")
            account_balance = 10000.0
            initial_balance = account_balance
            trades = []
            max_h = 0.0
            z_triggers = 0
            start_idx = 72 
            for i in range(start_idx, len(prices) - 1):
                window = prices[i-48:i]
                log_window = [math.log(p) for p in window]
                h_val = solve_hurst(log_window, window=24)
                if h_val > max_h: max_h = h_val
                
                if h_val >= h_thresh:
                    ma20 = np.mean(prices[i-20:i])
                    z, mu, sigma = calculate_zscore(prices[i-20:i], window=20)
                    
                    signal = None
                    if prices[i] > ma20 and z < -0.5: 
                        signal = "CALL"
                        z_triggers += 1
                    elif prices[i] < ma20 and z > 0.5: 
                        signal = "PUT"
                        z_triggers += 1
                    
                    if signal:
                        stake = account_balance * 0.02
                        win = (signal == "CALL" and prices[i+1] > prices[i]) or (signal == "PUT" and prices[i+1] < prices[i])
                        account_balance += (stake * 0.80) if win else -stake
                        trades.append({"win": win, "h": h_val})
            
            print(f"Max Hurst: {max_h:.4f} | Z-Triggers at H-Thresh: {z_triggers}")
            if trades:
                wins = [t for t in trades if t['win']]
                acc = len(wins) / len(trades) * 100
                roi = ((account_balance - initial_balance) / initial_balance) * 100
                print(f"[{asset}] Accuracy: {acc:.2f}% | ROI: {roi:.2f}% | Trades: {len(trades)}")
                return True
            return False

        if run_v9_flexible(data, h_thresh=0.50):
            pass 
