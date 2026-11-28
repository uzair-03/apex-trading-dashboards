import sys
import os
import json
import numpy as np

# Add scratch path
sys.path.append(r'C:\Users\mduza\.gemini\antigravity\scratch')
from apex_binary.paper_trader import ApexPaperTrader

def process():
    prices = [81580.05, 81579.89, 81580.51, 81579.29, 81578.59, 81578.37, 81578.73, 81579.71, 81580.39, 81580.42]
    
    # Mock Macro
    data_1h = [80700.77, 80733.75, 80736.03, 80830.33, 80807.96, 80873.79, 80821.21, 80927.72, 80971.67, 80990.11, 81418.01, 81378.25, 81476.18, 81271.96, 81437.83, 80734.88, 80720.47, 82044.49, 82210.07, 81471.13, 81501.72, 81169.08, 80736.01, 80824.61, 80832.33, 80822.86, 80740.4, 80767.97, 80966.57, 80940.0, 81196.94, 81054.65, 81072.0, 80953.38, 81445.9, 81575.85, 81941.09, 81858.96, 81961.99, 81821.02, 81821.18, 81833.92, 81745.65, 81545.2, 81199.18, 81249.93, 81058.8, 81240.01, 81224.03, 81082.26]
    data_meso = [81186.49, 81263.18, 81249.93, 81238.13, 81254.36, 81217.48, 81219.53, 81197.08, 81171.31, 81190.36, 81191.61, 81201.36, 81110.58, 81080.07, 81058.8, 81033.97, 81050.0, 81003.11, 81162.87, 81150.0, 81211.96, 81220.01, 81285.87, 81251.78, 81301.68, 81229.25, 81240.01, 81259.47, 81220.0, 81233.51, 81228.72, 81251.35, 81292.62, 81192.4, 81277.5, 81252.49, 81259.79, 81237.99, 81224.03, 81245.46, 81255.34, 81255.85, 81286.39, 81281.76, 81217.29, 81147.07, 81124.97, 81097.67, 81108.27, 81035.62]
    
    trader = ApexPaperTrader()
    
    # Pre-fill buffer to avoid "Waiting for buffer"
    trader.price_buffer = [prices[0]] * 19
    
    print("\n--- PROCESSING 5-MINUTE SCRAPE DATA ---")
    for p in prices:
        trader.run_iteration(data_1h, data_meso, p)
        
    print("\n--- FINAL REPORT ---")
    trader.save_ledger()
    with open(trader.ledger_file, 'r') as f:
        ledger = json.load(f)
        trades = ledger.get('trades', [])
        print(f"Final Balance: ${ledger['balance']:.2f}")
        print(f"Total Trades:  {len(trades)}")
        for t in trades:
            print(f"[{t['time']}] {t['signal']} @ {t['entry']} -> {t.get('result', 'STILL OPEN')}")

if __name__ == "__main__":
    process()
