const intervalMinutes = (iv) => {
  const map = { '1m': 1, '5m': 5, '15m': 15, '1h': 60 };
  return map[iv] || 15;
};

const fetchKlines = async (symbol, interval, days) => {
  // Input sanitization: Allow only alphanumeric characters for symbol
  const cleanSymbol = String(symbol).replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const limit = Math.min(1000, Math.ceil(days * 24 * 60 / intervalMinutes(interval)));
  const url = `https://api.binance.com/api/v3/klines?symbol=${cleanSymbol}USDT&interval=${interval}&limit=${limit}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Binance error for ${cleanSymbol}: ${r.status}`);
  const data = await r.json();
  return data.map(d => ({
    t: d[0], open: +d[1], high: +d[2], low: +d[3], close: +d[4], vol: +d[5]
  }));
};

const returns = (candles) => {
  return candles.map((c, i) => i === 0 ? 0 : (c.close - candles[i-1].close) / candles[i-1].close * 100);
};

const crossCorrelation = (btcRet, altRet, maxLag) => {
  const n = Math.min(btcRet.length, altRet.length);
  const results = [];
  for (let lag = 0; lag <= maxLag; lag++) {
    let sumXY = 0, sumX = 0, sumY = 0, sumX2 = 0, sumY2 = 0, cnt = 0;
    for (let i = lag; i < n; i++) {
      const x = btcRet[i - lag];
      const y = altRet[i];
      sumXY += x * y; sumX += x; sumY += y;
      sumX2 += x * x; sumY2 += y * y;
      cnt++;
    }
    const num = cnt * sumXY - sumX * sumY;
    const denSq = (cnt * sumX2 - sumX * sumX) * (cnt * sumY2 - sumY * sumY);
    // Fix: Division by zero risk and NaN propagation
    results.push(denSq <= 0 ? 0 : num / Math.sqrt(denSq));
  }
  const bestLag = results.indexOf(Math.max(...results));
  return { correlations: results, bestLag: bestLag === -1 ? 0 : bestLag, bestCorr: results[bestLag] || 0 };
};

const ema = (arr, period) => {
  const k = 2 / (period + 1);
  const result = [arr[0]];
  for (let i = 1; i < arr.length; i++) {
    result.push(arr[i] * k + result[i-1] * (1 - k));
  }
  return result;
};

const detectSignals = (btcCandles, threshold) => {
  const signals = [];
  const ret = returns(btcCandles);
  const smooth = ema(ret, 3);
  for (let i = 3; i < smooth.length; i++) {
    if (smooth[i] > threshold) signals.push({ idx: i, dir: 1, price: btcCandles[i].close });
    else if (smooth[i] < -threshold) signals.push({ idx: i, dir: -1, price: btcCandles[i].close });
  }
  const filtered = [];
  let lastIdx = -10;
  for (const s of signals) {
    if (s.idx - lastIdx >= 3) { filtered.push(s); lastIdx = s.idx; }
  }
  return filtered;
};

const simulateTrades = (altCandles, btcSignals, bestLag, coinName) => {
  const trades = [];
  const n = altCandles.length;
  // Use BigInt or integer cents to avoid floating point errors in PnL
  const BET_CENTS = 10000; 
  const WIN_PAYOUT_CENTS = 9000; 

  for (const sig of btcSignals) {
    const entryIdx = sig.idx + 1; 
    const exitIdx = entryIdx + bestLag;
    if (exitIdx >= n) continue;

    const entry = altCandles[entryIdx].close;
    const exit = altCandles[exitIdx].close;
    const actualMove = (exit - entry) / entry * 100;
    const win = (sig.dir === 1 && actualMove > 0) || (sig.dir === -1 && actualMove < 0);
    const pnlCents = win ? WIN_PAYOUT_CENTS : -BET_CENTS;

    trades.push({
      t: altCandles[entryIdx].t,
      coin: coinName,
      dir: sig.dir,
      entry,
      exit,
      actualMove,
      win,
      pnl: pnlCents / 100
    });
  }
  return trades;
};

const calcStats = (trades) => {
  if (trades.length === 0) return { winRate:0, roi:0, sharpe:0, maxDD:0, totalPnl:0, trades: 0 };
  const wins = trades.filter(t => t.win).length;
  const winRate = wins / trades.length * 100;
  const totalPnl = trades.reduce((acc, t) => acc + t.pnl, 0);
  const roi = (totalPnl / (trades.length * 100)) * 100;

  const avg = totalPnl / trades.length;
  const variance = trades.reduce((acc, t) => acc + Math.pow(t.pnl - avg, 2), 0) / trades.length;
  const sharpe = variance === 0 ? 0 : (avg / Math.sqrt(variance)) * Math.sqrt(252);

  let peak = 0, cum = 0, maxDD = 0;
  for (const t of trades) {
    cum += t.pnl;
    if (cum > peak) peak = cum;
    const dd = peak === 0 ? 0 : (peak - cum) / Math.abs(peak) * 100;
    if (dd > maxDD) maxDD = dd;
  }
  return { winRate, roi, sharpe, maxDD, totalPnl, trades: trades.length };
};

const run = async () => {
  const tf = '15m', days = 14, threshold = 0.3, maxLag = 10;
  const coins = ['SOL','ETH','DOGE','XRP'];
  const btcCandles = await fetchKlines('BTC', tf, days);
  const signals = detectSignals(btcCandles, threshold);
  let allTrades = [];
  
  for (const coin of coins) {
    const altCandles = await fetchKlines(coin, tf, days);
    const btcMap = new Map(btcCandles.map(c => [c.t, c]));
    const aligned = altCandles.filter(c => btcMap.has(c.t));
    const btcAligned = aligned.map(c => btcMap.get(c.t));
    const corrResult = crossCorrelation(returns(btcAligned), returns(aligned), maxLag);
    
    const btcTimestamps = btcAligned.map(c => c.t);
    const mappedSignals = signals.map(s => {
      const mappedIdx = btcTimestamps.indexOf(btcCandles[s.idx]?.t);
      return mappedIdx >= 0 ? { ...s, idx: mappedIdx } : null;
    }).filter(Boolean);

    const trades = simulateTrades(aligned, mappedSignals, corrResult.bestLag || 1, coin);
    allTrades.push(...trades);
    const stats = calcStats(trades);
    console.log(`${coin} | WinRate: ${stats.winRate.toFixed(1)}% | ROI: ${stats.roi.toFixed(1)}%`);
  }
  
  const overall = calcStats(allTrades);
  console.log(`\n=== OVERALL ===\nWin Rate: ${overall.winRate.toFixed(1)}%\nROI: ${overall.roi.toFixed(1)}%`);
};

run().catch(console.error);