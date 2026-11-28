import logging
import math
import threading
import time
from typing import Dict, List, Optional, Final, TypedDict
import pandas as pd
import yfinance as yf
from flask import Flask, jsonify
from flask_cors import CORS

# --- Component 1: Configuration & Schema ---
class Config:
    USD_INR_RATE: Final[float] = 83.5
    TREND_THRESHOLD: Final[float] = 0.03
    MIN_VOLATILITY: Final[float] = 0.005
    SYMBOLS: Final[List[str]] = ["TSLA", "NVDA", "AAPL", "META", "SPY", "QQQ"]
    SCAN_INTERVAL: Final[int] = 60
    MAX_RETRIES: Final[int] = 2

class AlertDict(TypedDict):
    symbol: str
    type: str
    strike: int
    expiry: str
    price: float
    premium_inr: float
    time: str
    confidence: str

class MarketDataDict(TypedDict):
    price_usd: float
    price_inr: float
    change: float

# --- Component 2: Thread-Safe State Manager ---
class DashboardState:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._market_data: Dict[str, MarketDataDict] = {}
        self._latest_alerts: List[AlertDict] = []

    def update_data(self, market: Dict[str, MarketDataDict], alerts: List[AlertDict]) -> None:
        with self._lock:
            self._market_data = market
            self._latest_alerts = alerts

    def get_market(self) -> Dict[str, MarketDataDict]:
        with self._lock:
            return self._market_data.copy()

    def get_alerts(self) -> List[AlertDict]:
        with self._lock:
            return self._latest_alerts.copy()

# --- Component 3: Signal Engine ---
def check_options_signals(df: pd.DataFrame, sym: str) -> Optional[AlertDict]:
    """Detects pullback signals based on historical price action."""
    required = {'Open', 'High', 'Low', 'Close'}
    if not required.issubset(df.columns) or len(df) < 25:
        return None

    try:
        past_5 = df.iloc[-6:-1]
        avg_range = (past_5['High'] - past_5['Low']).mean()
        sma_20 = df.iloc[-21:-1]['Close'].mean()
        latest = df.iloc[-1]
        daily_open = df.iloc[-6]['Open']

        if daily_open <= 0 or sma_20 <= 0 or (avg_range / daily_open) < Config.MIN_VOLATILITY:
            return None

        if abs(daily_open - sma_20) / sma_20 > Config.TREND_THRESHOLD:
            return None

        target_high = daily_open + avg_range
        target_low = daily_open - avg_range
        
        signal, strike = None, 0
        if latest['Low'] <= target_low < latest['Close']:
            signal, strike = "CALL", math.ceil(latest['Close'])
        elif latest['High'] >= target_high > latest['Close']:
            signal, strike = "PUT", math.floor(latest['Close'])

        if signal:
            return {
                "symbol": sym, "type": signal, "strike": strike, "expiry": "1DTE",
                "price": round(float(latest['Close']), 2),
                "premium_inr": round(150.0 * Config.USD_INR_RATE, 2),
                "time": latest.name.strftime("%H:%M:%S") if hasattr(latest.name, 'strftime') else "NOW",
                "confidence": "HIGH" if (avg_range / daily_open > 0.01) else "MEDIUM"
            }
    except (IndexError, ZeroDivisionError, AttributeError, TypeError):
        return None
    return None

# --- Component 4: Scanner & API ---
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
app = Flask(__name__)
CORS(app)
state = DashboardState()

def market_scanner() -> None:
    """Background task to fetch data and update state."""
    while True:
        new_market: Dict[str, MarketDataDict] = {}
        new_alerts: List[AlertDict] = []
        
        for sym in Config.SYMBOLS:
            for attempt in range(Config.MAX_RETRIES):
                try:
                    ticker = yf.Ticker(sym)
                    df = ticker.history(period="5d", interval="1h", timeout=10)
                    if df.empty: break
                    
                    latest = float(df.iloc[-1]['Close'])
                    prev = float(df.iloc[-2]['Close']) if len(df) > 1 else latest
                    
                    new_market[sym] = {
                        "price_usd": round(latest, 2),
                        "price_inr": round(latest * Config.USD_INR_RATE, 2),
                        "change": round(((latest - prev) / prev) * 100, 2) if prev != 0 else 0.0
                    }
                    
                    alert = check_options_signals(df, sym)
                    if alert and not any(a['symbol'] == sym and a['type'] == alert['type'] for a in new_alerts):
                        new_alerts.append(alert)
                    break
                except Exception as e:
                    logger.warning(f"Attempt {attempt+1} failed for {sym}: {e}")
                    time.sleep(1)
        
        state.update_data(new_market, new_alerts)
        time.sleep(Config.SCAN_INTERVAL)

@app.route('/api/market')
def get_market(): return jsonify(state.get_market())

@app.route('/api/alerts')
def get_alerts(): return jsonify(state.get_alerts())

if __name__ == '__main__':
    threading.Thread(target=market_scanner, daemon=True).start()
    app.run(port=5000, threaded=True)