import os
import logging
import math
import numpy as np
from typing import List, Dict, Any, Union
from enum import Enum
from dataclasses import dataclass
import sys

# --- Configuration & Environment ---
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger("ApexMTF")

try:
    SCRATCH_PATH = os.getenv("APEX_SCRATCH_PATH", r"C:\Users\mduza\.gemini\antigravity\scratch")
    if SCRATCH_PATH not in sys.path:
        sys.path.append(SCRATCH_PATH)
    from apex_futures.core import solve_hurst, calculate_zscore
except ImportError:
    logger.error("Critical dependency 'apex_futures.core' not found.")
    sys.exit(1)

@dataclass(frozen=True)
class Constants:
    MIN_DATA_LEN: int = 48
    MA_WINDOW: int = 20
    Z_THRESHOLD: float = 2.5
    EPSILON: float = 1e-9

class SignalState(Enum):
    STANDBY = "STANDBY"
    CALL = "CALL"
    PUT = "PUT"

class ApexMTF_Matrix:
    """Production-grade MTF Fractal Matrix Engine."""

    def __init__(self) -> None:
        logger.info("Apex MTF Matrix Initialized.")

    @staticmethod
    def sanitize_data(data: List[float]) -> np.ndarray:
        """Filters non-positive values and converts to numpy array."""
        arr = np.array(data, dtype=float)
        arr = arr[np.isfinite(arr)]
        return np.maximum(arr, Constants.EPSILON)

    def get_apex_hurst(self, data: List[float]) -> float:
        """Safe wrapper for Hurst calculation."""
        if len(data) < Constants.MIN_DATA_LEN:
            return 0.5
        try:
            clean_data = self.sanitize_data(data)
            # Ensure input is a list/array for the core engine
            return float(solve_hurst(np.log(clean_data).tolist(), window=24))
        except Exception as e:
            logger.warning(f"Hurst calculation failed: {e}")
            return 0.5

    def analyze_market_cascade(self, data_1h: List[float], data_30m: List[float], 
                               data_4m: List[float], data_2m: List[float], 
                               data_1m: List[float]) -> Dict[str, Any]:
        """
        Executes cascading fractal alignment logic with positional arguments.
        """
        results = {
            "signal": SignalState.STANDBY.value,
            "hurst_1h": 0.5,
            "hurst_30m": 0.5,
            "hurst_4m": 0.5,
            "z_1m": 0.0,
            "macro_trend": "NONE"
        }

        try:
            # 1. Macro
            if len(data_1h) < Constants.MA_WINDOW: return results
            
            results["hurst_1h"] = self.get_apex_hurst(data_1h)
            ma_1h = float(np.mean(data_1h[-Constants.MA_WINDOW:]))
            if results["hurst_1h"] > 0.60:
                results["macro_trend"] = "BULLISH" if data_1h[-1] > ma_1h else "BEARISH"

            # 2. Meso
            results["hurst_30m"] = self.get_apex_hurst(data_30m)
            results["hurst_4m"] = self.get_apex_hurst(data_4m)
            meso_reverting = results["hurst_30m"] < 0.5 and results["hurst_4m"] < 0.45

            # 3. Micro
            if len(data_1m) >= Constants.MA_WINDOW:
                # Handle potential tuple return from calculate_zscore
                z_res = calculate_zscore(data_1m, window=Constants.MA_WINDOW)
                results["z_1m"] = float(z_res[0] if isinstance(z_res, (list, tuple)) else z_res)

            # 4. Decision
            if results["macro_trend"] == "BULLISH" and meso_reverting and results["z_1m"] < -Constants.Z_THRESHOLD:
                results["signal"] = SignalState.CALL.value
            elif results["macro_trend"] == "BEARISH" and meso_reverting and results["z_1m"] > Constants.Z_THRESHOLD:
                results["signal"] = SignalState.PUT.value
            
        except Exception as e:
            logger.error(f"Cascade execution error: {e}")
            
        return results

if __name__ == "__main__":
    matrix = ApexMTF_Matrix()
    # Smoke test
    test_data = [100.0] * 50
    print(matrix.analyze_market_cascade(test_data, test_data, test_data, test_data, test_data))