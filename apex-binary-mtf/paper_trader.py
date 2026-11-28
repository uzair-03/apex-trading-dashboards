import os
import json
import logging
import tempfile
import argparse
import sys
from pathlib import Path
from datetime import datetime, timezone
from typing import TypedDict, List, Optional, Any
from collections import deque

# Mocking the missing dependency for sandbox compatibility
class MockApexMTF_Matrix:
    def analyze_market_cascade(self, **kwargs) -> dict:
        return {"signal": "STANDBY"}

try:
    from apex_binary.mtf_matrix_engine import ApexMTF_Matrix
except ImportError:
    ApexMTF_Matrix = MockApexMTF_Matrix

# Configure Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler()]
)
logger = logging.getLogger(__name__)

class Trade(TypedDict):
    time: str
    signal: str
    entry: float
    status: str
    exit: Optional[float]
    win: Optional[bool]
    result: Optional[str]

class ApexPaperTrader:
    """Hardened Paper Trader with Atomic Persistence and FSM logic."""

    def __init__(self, initial_balance: float = 1000.0, stake: float = 100.0, payout: float = 0.60):
        if initial_balance <= 0 or stake <= 0:
            raise ValueError("Balance and stake must be positive values.")
        
        self.balance = initial_balance
        self.stake = stake
        self.payout = payout
        self.matrix = ApexMTF_Matrix()
        self.price_buffer: deque = deque(maxlen=50)
        self.trades: List[Trade] = []
        
        # Use relative path or environment variable for cross-platform compatibility
        base_dir = Path(os.getenv("APEX_DATA_DIR", "./data"))
        base_dir.mkdir(parents=True, exist_ok=True)
        self.ledger_path = base_dir / "paper_ledger.json"
        
        self._load_ledger()

    def _load_ledger(self) -> None:
        if not self.ledger_path.exists():
            return
        try:
            with open(self.ledger_path, 'r') as f:
                data = json.load(f)
                self.trades = data.get('trades', [])
                self.balance = float(data.get('balance', self.balance))
        except (json.JSONDecodeError, OSError, ValueError) as e:
            logger.error(f"Failed to load ledger: {e}. Starting fresh.")

    def save_ledger(self) -> None:
        """Atomic write using tempfile and os.replace."""
        data = {"balance": self.balance, "trades": self.trades}
        tmp_file = tempfile.NamedTemporaryFile('w', dir=self.ledger_path.parent, delete=False)
        try:
            json.dump(data, tmp_file, indent=4)
            tmp_file.flush()
            os.fsync(tmp_file.fileno())
            tmp_file.close()
            os.replace(tmp_file.name, self.ledger_path)
        except OSError as e:
            logger.error(f"Atomic write failed: {e}")
            if os.path.exists(tmp_file.name):
                os.remove(tmp_file.name)

    def log_trade(self, signal: str, entry_price: float) -> None:
        trade: Trade = {
            "time": datetime.now(timezone.utc).isoformat(),
            "signal": signal,
            "entry": entry_price,
            "status": "OPEN",
            "exit": None, "win": None, "result": None
        }
        self.trades.append(trade)
        self.save_ledger()
        logger.info(f"Opened Virtual {signal} at {entry_price}")

    def update_open_trades(self, current_price: float) -> None:
        now = datetime.now(timezone.utc)
        for t in self.trades:
            if t['status'] == "OPEN":
                try:
                    entry_time = datetime.fromisoformat(t['time'])
                    if (now - entry_time).total_seconds() >= 60:
                        t['exit'] = current_price
                        t['win'] = (t['signal'] == "CALL" and t['exit'] > t['entry']) or \
                                   (t['signal'] == "PUT" and t['exit'] < t['entry'])
                        
                        profit = self.stake * self.payout
                        if t['win']:
                            self.balance += profit
                            t['result'] = f"+${profit:.2f}"
                        else:
                            self.balance -= self.stake
                            t['result'] = f"-${self.stake:.2f}"
                        
                        t['status'] = "CLOSED"
                        logger.info(f"Trade Closed: {t['signal']} | Win: {t['win']} | Balance: ${self.balance:.2f}")
                except (ValueError, TypeError) as e:
                    logger.error(f"Trade resolution error: {e}")
        self.save_ledger()

    def run_iteration(self, data_1h: List[float], data_meso: List[float], current_price: float) -> None:
        # Validate inputs
        if not (isinstance(current_price, (int, float)) and 0 < current_price < float('inf')):
            logger.warning("Invalid price received. Skipping.")
            return
        if len(data_1h) < 20 or len(data_meso) < 20:
            logger.warning("Insufficient historical data provided.")
            return

        self.price_buffer.append(current_price)
        if len(self.price_buffer) < 20:
            logger.debug(f"Buffering: {len(self.price_buffer)}/20")
            return

        try:
            result = self.matrix.analyze_market_cascade(
                data_1h=data_1h, data_30m=data_meso, data_4m=data_meso,
                data_2m=list(self.price_buffer), data_1m=list(self.price_buffer)
            )
            if result.get('signal') != "STANDBY" and not any(t['status'] == "OPEN" for t in self.trades):
                self.log_trade(result['signal'], current_price)
        except Exception as e:
            logger.error(f"Matrix Engine failure: {e}")

        self.update_open_trades(current_price)
        self._report_stats()

    def _report_stats(self) -> None:
        closed = [t for t in self.trades if t['status'] == "CLOSED"]
        total = len(closed)
        wins = sum(1 for t in closed if t.get('win'))
        acc = (wins / total * 100) if total > 0 else 0.0
        roi = ((self.balance - 1000.0) / 1000.0) * 100
        logger.info(f"STATS: Acc {acc:.2f}% | ROI {roi:.2f}% | Bal ${self.balance:.2f}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("price", type=float, help="Current market price")
    args = parser.parse_args()
    
    trader = ApexPaperTrader()
    # Mock data injection for demonstration
    trader.run_iteration([80000.0]*50, [80000.0]*50, args.price)