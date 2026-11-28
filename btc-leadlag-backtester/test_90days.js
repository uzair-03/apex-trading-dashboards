// native fetch used

const fetchKlines = async (symbol, interval, days) => {
  // Binance limits to 1000 candles per request.
  // 90 days of 1h candles = 90 * 24 = 2160 candles.
  // We need to paginate.
  let allCandles = [];
  let endTime = Date.now();
  const limit = 1000;
  
  while (allCandles.length < (days * 24) && allCandles.length < 3000) {
    const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}USDT&interval=${interval}&limit=${limit}&endTime=${endTime}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Binance error for ${symbol}: ${r.status}`);
    const data = await r.json();
    if (data.length === 0) break;
    
    const mapped = data.map(d => ({ t: d[0], close: +d[4] }));
    allCandles = [...mapped, ...allCandles];
    endTime = data[0][0] - 1; // before the first candle of this batch
    
    // Sleep to avoid rate limit
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // Return the last `days * 24` candles
  return allCandles.slice(-(days * 24));
};

const run = async () => {
  const days = 90;
  const tf = '1h';
  const lookback = 2;
  const threshold = 1.0;
  
  console.log(`📡 Fetching ${days} days of data for BTC and SOL (1h candles)...`);
  
  const btcCandles = await fetchKlines('BTC', tf, days);
  const solCandles = await fetchKlines('SOL', tf, days);
  
  console.log(`✅ Loaded ${btcCandles.length} BTC candles and ${solCandles.length} SOL candles.`);
  
  // Detect Signals (≥1% move in 2 candles)
  const signals = [];
  for (let i = lookback; i < btcCandles.length; i++) {
    const move = (btcCandles[i].close - btcCandles[i - lookback].close) / btcCandles[i - lookback].close * 100;
    if (move > threshold) signals.push({ idx: i, dir: 1, t: btcCandles[i].t });
    else if (move < -threshold) signals.push({ idx: i, dir: -1, t: btcCandles[i].t });
  }
  
  // Deduplicate (min 3 hours between signals)
  const filteredSignals = [];
  let lastIdx = -10;
  for (const s of signals) {
    if (s.idx - lastIdx >= 3) { filteredSignals.push(s); lastIdx = s.idx; }
  }
  
  console.log(`⚡ Detected ${filteredSignals.length} high-momentum BTC signals over 90 days.`);
  
  // Simulate SOL Trades (9 hour lag)
  const lag = 9;
  let wins = 0;
  let losses = 0;
  let totalPnl = 0;
  
  // Map SOL candles by timestamp for quick lookup
  const solMap = new Map(solCandles.map((c, i) => [c.t, i]));
  
  for (const sig of filteredSignals) {
    const solStartIdx = solMap.get(sig.t);
    if (solStartIdx === undefined) continue;
    
    const entryIdx = solStartIdx + 1;
    const exitIdx = entryIdx + lag;
    
    if (exitIdx >= solCandles.length) continue;
    
    const entryPrice = solCandles[entryIdx].close;
    const exitPrice = solCandles[exitIdx].close;
    
    const actualMove = (exitPrice - entryPrice) / entryPrice * 100;
    const win = (sig.dir === 1 && actualMove > 0) || (sig.dir === -1 && actualMove < 0);
    
    if (win) {
        wins++;
        totalPnl += 90; // Binary win payout
    } else {
        losses++;
        totalPnl -= 100; // Binary loss
    }
  }
  
  const totalTrades = wins + losses;
  const winRate = (wins / totalTrades) * 100;
  const roi = (totalPnl / (totalTrades * 100)) * 100;
  
  console.log('\n======================================');
  console.log('📈 90-DAY ROBUSTNESS TEST (BTC -> SOL)');
  console.log('======================================');
  console.log(`Strategy: BTC moves ≥1% in 2h → Buy SOL for 9h`);
  console.log(`Total Trades Executed: ${totalTrades}`);
  console.log(`Wins: ${wins}`);
  console.log(`Losses: ${losses}`);
  console.log(`Win Rate: ${winRate.toFixed(1)}%`);
  console.log(`ROI: ${roi > 0 ? '+' : ''}${roi.toFixed(1)}%`);
  
  if (winRate > 52.6) {
      console.log('\n✅ VERDICT: THE EDGE IS REAL. It survives the 90-day stress test.');
  } else {
      console.log('\n❌ VERDICT: EDGE FAILED. 14-day results were a fluke. Do not trade this.');
  }
};

run().catch(console.error);
