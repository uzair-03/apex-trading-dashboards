import sys
import os
import numpy as np

# Add scratch path
sys.path.append(r'C:\Users\mduza\.gemini\antigravity\scratch')
from apex_binary.mtf_matrix_engine import ApexMTF_Matrix

# Real Data from Binance/IQCent
data_1h = [80700.77, 80733.75, 80736.03, 80830.33, 80807.96, 80873.79, 80821.21, 80927.72, 80971.67, 80990.11, 81418.01, 81378.25, 81476.18, 81271.96, 81437.83, 80734.88, 80720.47, 82044.49, 82210.07, 81471.13, 81501.72, 81169.08, 80736.01, 80824.61, 80832.33, 80822.86, 80740.4, 80767.97, 80966.57, 80940.0, 81196.94, 81054.65, 81072.0, 80953.38, 81445.9, 81575.85, 81941.09, 81858.96, 81961.99, 81821.02, 81821.18, 81833.92, 81745.65, 81545.2, 81199.18, 81249.93, 81058.8, 81240.01, 81224.03, 81082.26]
data_5m = [81186.49, 81263.18, 81249.93, 81238.13, 81254.36, 81217.48, 81219.53, 81197.08, 81171.31, 81190.36, 81191.61, 81201.36, 81110.58, 81080.07, 81058.8, 81033.97, 81050.0, 81003.11, 81162.87, 81150.0, 81211.96, 81220.01, 81285.87, 81251.78, 81301.68, 81229.25, 81240.01, 81259.47, 81220.0, 81233.51, 81228.72, 81251.35, 81292.62, 81192.4, 81277.5, 81252.49, 81259.79, 81237.99, 81224.03, 81245.46, 81255.34, 81255.85, 81286.39, 81281.76, 81217.29, 81147.07, 81124.97, 81097.67, 81108.27, 81035.62]
current_iqcent_price = 81080.63

# Construct 1m buffer (synthetic for now, but centered on IQCent price)
# We need at least 20 periods for Z-score.
data_1m = np.random.normal(current_iqcent_price, 2, 20).tolist()
data_1m[-1] = current_iqcent_price # Final tick is real

matrix = ApexMTF_Matrix()
result = matrix.analyze_market_cascade(
    data_1h=data_1h,
    data_30m=data_5m, # Use 5m as proxy for Meso
    data_4m=data_5m, 
    data_2m=data_1m, 
    data_1m=data_1m
)

print("\n--- FINAL VERDICT ---")
if result['signal'] != "STANDBY":
    print(f"SIGNAL: {result['signal']}")
    print(f"ACTION: Go to IQCent and press {result['signal']}!")
else:
    print("STATUS: Waiting for Fractal Alignment. Currently in Standby.")
