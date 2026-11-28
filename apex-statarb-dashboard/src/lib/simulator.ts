import { useState, useEffect, useRef, useCallback } from 'react';

export type TradingPair = 'BTC/ETH' | 'BTC/LTC' | 'BTC/SOL' | 'BTC/STX' | 'BTC/WBTC' | 'USDT/USDC' | 'BTC/BCH' | 'BTC/ETC' | 'BTC/BSV' | 'BTC/BTG' | 'BTC/XEC';

export const PAIR_CONFIGS: Record<TradingPair, { leadName: string, lagName: string, initLead: number, initBeta: number, avgLagMs: number, lagTicks: number }> = {
  'BTC/ETH': { leadName: 'BTC', lagName: 'ETH', initLead: 65000, initBeta: 0.0521, avgLagMs: 1500, lagTicks: 3 },
  'BTC/SOL': { leadName: 'BTC', lagName: 'SOL', initLead: 65000, initBeta: 0.00223, avgLagMs: 2500, lagTicks: 5 },
  'BTC/LTC': { leadName: 'BTC', lagName: 'LTC', initLead: 65000, initBeta: 0.00123, avgLagMs: 4500, lagTicks: 9 },
  'BTC/STX': { leadName: 'BTC', lagName: 'STX', initLead: 65000, initBeta: 0.00003, avgLagMs: 3000, lagTicks: 6 },
  'BTC/WBTC': { leadName: 'BTC', lagName: 'WBTC', initLead: 65000, initBeta: 1.0, avgLagMs: 10, lagTicks: 1 },
  'USDT/USDC': { leadName: 'USDT', lagName: 'USDC', initLead: 1.0000, initBeta: 1.0, avgLagMs: 50, lagTicks: 1 },
  'BTC/BCH': { leadName: 'BTC', lagName: 'BCH', initLead: 65000, initBeta: 0.007, avgLagMs: 4000, lagTicks: 8 },
  'BTC/ETC': { leadName: 'BTC', lagName: 'ETC', initLead: 65000, initBeta: 0.00045, avgLagMs: 4500, lagTicks: 9 },
  'BTC/BSV': { leadName: 'BTC', lagName: 'BSV', initLead: 65000, initBeta: 0.001, avgLagMs: 5000, lagTicks: 10 },
  'BTC/BTG': { leadName: 'BTC', lagName: 'BTG', initLead: 65000, initBeta: 0.0005, avgLagMs: 6000, lagTicks: 12 },
  'BTC/XEC': { leadName: 'BTC', lagName: 'XEC', initLead: 65000, initBeta: 0.0000007, avgLagMs: 6500, lagTicks: 13 },
};

export interface DataPoint {
  time: number;
  lead: number;
  lag: number;
  leadScaled: number;
  spread: number;
  zScore: number;
}

export interface Trade {
  id: string;
  time: number;
  type: 'BUY' | 'SELL';
  asset: string;
  price: number;
  size: number;
  zScore: number;
  pnl?: number;
}

export interface SystemState {
  isRunning: boolean;
  isPausedDueToHurst: boolean;
  pair: TradingPair;
  beta: number;
  hurst: number;
  zScore: number;
  spread: number;
  leadPrice: number;
  lagPrice: number;
  inTrade: boolean;
  activeTrades: Trade[];
  tradeLog: Trade[];
  pnl: number;
  balance: number;
  leverage: number;
  zScoreEntry: number;
  zScoreExit: number;
  dataHistory: DataPoint[];
  manualTimeStopMs: number;
}

const HISTORY_LENGTH = 120;
const TICK_RATE_MS = 500; // Micro loop speed

export function useSimulator(botMode: 'AUTO' | 'MANUAL' | 'GEMINI' = 'AUTO') {
  const [state, setState] = useState<SystemState>({
    isRunning: false,
    isPausedDueToHurst: false,
    pair: 'BTC/ETH',
    beta: PAIR_CONFIGS['BTC/ETH'].initBeta,
    hurst: 0.42, // Mean-reverting by default
    zScore: 0,
    spread: 0,
    leadPrice: PAIR_CONFIGS['BTC/ETH'].initLead,
    lagPrice: PAIR_CONFIGS['BTC/ETH'].initLead * PAIR_CONFIGS['BTC/ETH'].initBeta,
    inTrade: false,
    activeTrades: [],
    tradeLog: [],
    pnl: 0,
    balance: 1000, // Initial balance of $1000
    leverage: 5,
    zScoreEntry: 3.0,
    zScoreExit: 0.5,
    dataHistory: [],
    manualTimeStopMs: 8000,
  });

  const stateRef = useRef(state);
  stateRef.current = state;
  const modeRef = useRef(botMode);
  modeRef.current = botMode;

  const timerRef = useRef<number | null>(null);

  // Internal simulator variables not in React state to avoid lag
  const internal = useRef({
    leadPrice: PAIR_CONFIGS['BTC/ETH'].initLead,
    lagPrice: PAIR_CONFIGS['BTC/ETH'].initLead * PAIR_CONFIGS['BTC/ETH'].initBeta,
    spreadHistory: [0], // For z-score
    ticks: 0,
    nextLeadJump: 0,
    lagBuffer: [] as number[],
    tradeStartTick: 0,
    isManualTrade: false,
  });

  const calculateZScore = (spread: number, history: number[]) => {
    if (history.length < 2) return 0;
    const mean = history.reduce((a, b) => a + b, 0) / history.length;
    const stdDev = Math.sqrt(history.map(x => Math.pow(x - mean, 2)).reduce((a, b) => a + b, 0) / history.length);
    if (stdDev === 0) return 0;
    return (spread - mean) / stdDev;
  };

  const executeTradeMsg = (type: 'BUY' | 'SELL', asset: string, price: number, zScore: number, size: number) => {
    return {
      id: Math.random().toString(36).substring(7),
      time: Date.now(),
      type,
      asset,
      price,
      size,
      zScore
    };
  };

  const closeAllPositions = (currentLead: number, currentLag: number, currentBeta: number) => {
    const s = stateRef.current;
    if (s.activeTrades.length === 0) return s;
    
    let totalPnl = 0;
    const closedTrades = s.activeTrades.map(t => {
      const currentPrice = t.asset === PAIR_CONFIGS[s.pair].leadName ? currentLead : currentLag;
      let pnlAmt = 0;
      
      // Binance Taker Fees (0.04% entry + 0.04% exit = 0.08%) + Slippage (0.02%)
      const FRICTION_RATE = 0.0010; // 0.1% round-trip cost per leg

      if (t.type === 'BUY') {
        pnlAmt = (currentPrice - t.price) * t.size;
      } else {
        pnlAmt = (t.price - currentPrice) * t.size;
      }
      
      // Deduct friction
      const nominalValue = t.price * t.size;
      pnlAmt -= (nominalValue * FRICTION_RATE);
      
      totalPnl += pnlAmt;
      
      return { ...t, pnl: pnlAmt }; 
    });

    return {
      activeTrades: [],
      tradeLog: [...closedTrades, ...s.tradeLog].slice(0, 50),
      pnl: s.pnl + totalPnl, 
      balance: Math.max(0, s.balance + totalPnl),
      inTrade: false
    };
  };

  const tick = useCallback(() => {
    const s = stateRef.current;
    const int = internal.current;
    const config = PAIR_CONFIGS[s.pair];
    int.ticks++;

    // 1. Simulate Price Action (Lead moves, Lag follows)
    // Add random walk
    let noiseScale = config.initLead * 0.0003;
    let jumpScale = config.initLead * 0.004;
    
    // Custom tight parameters for Stablecoin pairs
    if (s.pair === 'USDT/USDC') {
      noiseScale = 0.0001; 
      jumpScale = 0.001; 
    }

    const leadNoise = (Math.random() - 0.5) * noiseScale; 
    
    // Occasionally Lead does a sudden jump
    if (int.ticks % 40 === 0) {
      int.nextLeadJump = (Math.random() > 0.5 ? 1 : -1) * (jumpScale + Math.random() * (jumpScale * 0.5));
    }
    
    if (int.nextLeadJump !== 0) {
      int.leadPrice += int.nextLeadJump;
      int.nextLeadJump = 0; // Jump happened
    } else {
      int.leadPrice += leadNoise;
    }

    int.lagBuffer.push(int.leadPrice);
    if (int.lagBuffer.length > config.lagTicks) {
      const laggedLead = int.lagBuffer.shift()!;
      int.lagPrice = laggedLead * s.beta + (Math.random() - 0.5) * (config.initLead * config.initBeta * 0.0005); // small noise
    } else {
      int.lagPrice = int.leadPrice * s.beta;
    }

    // 2. Micro Math Execution
    const liveSpread = int.lagPrice - (s.beta * int.leadPrice);
    
    int.spreadHistory.push(liveSpread);
    if (int.spreadHistory.length > 50) int.spreadHistory.shift();

    const liveZScore = calculateZScore(liveSpread, int.spreadHistory);
    
    // Macro Math (Every ~20 ticks, recalibrate)
    let newBeta = s.beta;
    let newHurst = s.hurst;
    let isPaused = s.isPausedDueToHurst;
    if (int.ticks % 40 === 0) {
      newBeta = s.beta + (Math.random() - 0.5) * (config.initBeta * 0.001);
      newHurst = s.hurst + (Math.random() * 0.1 - 0.06); 
      if (newHurst < 0.2) newHurst = 0.2;
      if (newHurst > 0.6) newHurst = 0.6;
      isPaused = newHurst > 0.45;
    }

    let newState: Partial<SystemState> = {
      leadPrice: int.leadPrice,
      lagPrice: int.lagPrice,
      spread: liveSpread,
      zScore: liveZScore,
      beta: newBeta,
      hurst: newHurst,
      isPausedDueToHurst: isPaused,
    };

    const newHistoryPoint: DataPoint = {
      time: Date.now(),
      lead: int.leadPrice,
      lag: int.lagPrice,
      leadScaled: int.leadPrice * newBeta,
      spread: liveSpread,
      zScore: liveZScore,
    };
    
    const updatedHistory = [...s.dataHistory, newHistoryPoint].slice(-HISTORY_LENGTH);
    newState.dataHistory = updatedHistory;

    // Trading Logic
    if (s.inTrade) {
      // Exit Triggers
      const tradeAgeTicks = int.ticks - int.tradeStartTick;
      if (int.isManualTrade) {
        if (tradeAgeTicks >= s.manualTimeStopMs / TICK_RATE_MS) {
          console.log(`⏰ [MANUAL ${s.manualTimeStopMs / 1000}s TIMEOUT] Closing manual position.`);
          Object.assign(newState, closeAllPositions(int.leadPrice, int.lagPrice, newBeta));
          int.isManualTrade = false;
        }
      } else {
        if (Math.abs(liveZScore) < s.zScoreExit) {
          console.log(`💰 [PROFIT] Spread Reverted. Z-Score: ${liveZScore.toFixed(2)}. Closing positions.`);
          Object.assign(newState, closeAllPositions(int.leadPrice, int.lagPrice, newBeta));
        } else if (Math.abs(liveZScore) > s.zScoreEntry + 1.5) {
          console.log(`🛑 [STOP LOSS] Spread Diverging further. Z-Score: ${liveZScore.toFixed(2)}. Cutting losses.`);
          Object.assign(newState, closeAllPositions(int.leadPrice, int.lagPrice, newBeta));
        } else if (tradeAgeTicks > 20) { // 20 ticks = 10 seconds timeout
          console.log(`⏰ [TIME STOP] Movement stalled (10s elapsed). Hedging out.`);
          Object.assign(newState, closeAllPositions(int.leadPrice, int.lagPrice, newBeta));
        }
      }
    } else if (s.isRunning && !isPaused && s.balance > 0 && modeRef.current === 'AUTO') {
      if (!s.inTrade) {
        if (liveZScore < -s.zScoreEntry) {
          newState.inTrade = true;
          int.tradeStartTick = int.ticks;
          // Allocate dollar-neutral trade based on balance & leverage
          const tradeValueEachLeg = (s.balance * s.leverage) / 2;
          const lagSize = tradeValueEachLeg / int.lagPrice;
          const leadSize = tradeValueEachLeg / int.leadPrice;
          
          const lagTrade = executeTradeMsg('BUY', config.lagName, int.lagPrice, liveZScore, lagSize);
          const leadTrade = executeTradeMsg('SELL', config.leadName, int.leadPrice, liveZScore, leadSize);
          newState.activeTrades = [lagTrade, leadTrade];
          
          console.log(`⚡ [TRIGGER] ${config.leadName} Spiked! ${config.lagName} Lagging. Z-Score: ${liveZScore.toFixed(2)}`);
          
        } else if (liveZScore > s.zScoreEntry) {
          newState.inTrade = true;
          int.tradeStartTick = int.ticks;
          const tradeValueEachLeg = (s.balance * s.leverage) / 2;
          const lagSize = tradeValueEachLeg / int.lagPrice;
          const leadSize = tradeValueEachLeg / int.leadPrice;

          const lagTrade = executeTradeMsg('SELL', config.lagName, int.lagPrice, liveZScore, lagSize);
          const leadTrade = executeTradeMsg('BUY', config.leadName, int.leadPrice, liveZScore, leadSize);
          newState.activeTrades = [lagTrade, leadTrade];
          
          console.log(`⚡ [TRIGGER] ${config.leadName} Dumped! ${config.lagName} Lagging. Z-Score: ${liveZScore.toFixed(2)}`);
        }
      }
    } else if (isPaused && s.inTrade && !int.isManualTrade) {
      Object.assign(newState, closeAllPositions(int.leadPrice, int.lagPrice, newBeta));
    }

    setState(prev => ({ ...prev, ...newState }));

  }, []);

  useEffect(() => {
    // ALWAYS run feed to keep charts updating
    timerRef.current = window.setInterval(tick, TICK_RATE_MS);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [tick]);

  const toggleRunning = () => {
    setState(s => ({ ...s, isRunning: !s.isRunning }));
  };

  const setRunningStatus = (status: boolean) => {
    setState(s => ({ ...s, isRunning: status }));
  };

  const executeManualTrade = (direction: 'LONG' | 'SHORT') => {
    const s = stateRef.current;
    if (s.inTrade || s.balance <= 0) return;

    const int = internal.current;
    const config = PAIR_CONFIGS[s.pair];
    
    // Allocate dollar-neutral trade
    const tradeValueEachLeg = (s.balance * s.leverage) / 2;
    const lagSize = tradeValueEachLeg / int.lagPrice;
    const leadSize = tradeValueEachLeg / int.leadPrice;

    int.tradeStartTick = int.ticks;
    int.isManualTrade = true;

    let lagTrade, leadTrade;
    
    if (direction === 'LONG') {
      lagTrade = executeTradeMsg('BUY', config.lagName, int.lagPrice, s.zScore, lagSize);
      leadTrade = executeTradeMsg('SELL', config.leadName, int.leadPrice, s.zScore, leadSize);
    } else {
      lagTrade = executeTradeMsg('SELL', config.lagName, int.lagPrice, s.zScore, lagSize);
      leadTrade = executeTradeMsg('BUY', config.leadName, int.leadPrice, s.zScore, leadSize);
    }

    setState(prev => ({
      ...prev,
      inTrade: true,
      activeTrades: [lagTrade, leadTrade],
      isRunning: false // Turn off auto bot when trading manually
    }));
  };

  const setLeverage = (leverage: number) => {
    setState(s => ({ ...s, leverage }));
  };

  const setTimeStop = (manualTimeStopMs: number) => {
    setState(s => ({ ...s, manualTimeStopMs }));
  };

  const resetAccount = (balance: number) => {
    setState(s => ({ 
      ...s, 
      balance, 
      pnl: 0, 
      inTrade: false, 
      activeTrades: [],
      tradeLog: [],
      isRunning: false
    }));
    internal.current.isManualTrade = false;
  };

  const changePair = (pair: TradingPair) => {
    const config = PAIR_CONFIGS[pair];
    setState(s => ({
      ...s,
      pair,
      isRunning: false,
      beta: config.initBeta,
      leadPrice: config.initLead,
      lagPrice: config.initLead * config.initBeta,
      spread: 0,
      zScore: 0,
      hurst: 0.42,
      inTrade: false,
      activeTrades: [],
      tradeLog: [],
      pnl: 0,
      dataHistory: []
    }));
    internal.current = {
      leadPrice: config.initLead,
      lagPrice: config.initLead * config.initBeta,
      spreadHistory: [0],
      ticks: 0,
      nextLeadJump: 0,
      lagBuffer: [],
      tradeStartTick: 0,
      isManualTrade: false,
    };
  };

  return { state, toggleRunning, changePair, executeManualTrade, setRunningStatus, setLeverage, resetAccount, setTimeStop };
}
