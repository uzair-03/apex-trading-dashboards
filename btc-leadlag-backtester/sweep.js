// ═══════════════════════════════════════════════════════════════════════
// BTC THRESHOLD SWEEP — Find the minimum BTC move that forces ALTs to follow
// ═══════════════════════════════════════════════════════════════════════

const intervalMinutes = (iv) => ({ '1m':1, '5m':5, '15m':15, '1h':60 }[iv] || 15);

const fetchKlines = async (symbol, interval, days) => {
  const limit = Math.min(1000, Math.ceil(days * 24 * 60 / intervalMinutes(interval)));
  const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}USDT&interval=${interval}&limit=${limit}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Binance error for ${symbol}: ${r.status}`);
  const data = await r.json();
  return data.map(d => ({ t: d[0], open: +d[1], high: +d[2], low: +d[3], close: +d[4], vol: +d[5] }));
};

const returns = (candles) => candles.map((c, i) => i === 0 ? 0 : (c.close - candles[i-1].close) / candles[i-1].close * 100);

const ema = (arr, period) => {
  const k = 2 / (period + 1);
  const result = [arr[0]];
  for (let i = 1; i < arr.length; i++) result.push(arr[i] * k + result[i-1] * (1-k));
  return result;
};

const crossCorrelation = (btcRet, altRet, maxLag) => {
  const n = Math.min(btcRet.length, altRet.length);
  const results = [];
  for (let lag = 0; lag <= maxLag; lag++) {
    let sumXY=0,sumX=0,sumY=0,sumX2=0,sumY2=0,cnt=0;
    for (let i = lag; i < n; i++) {
      const x = btcRet[i-lag], y = altRet[i];
      sumXY+=x*y; sumX+=x; sumY+=y; sumX2+=x*x; sumY2+=y*y; cnt++;
    }
    const num = cnt*sumXY - sumX*sumY;
    const den = Math.sqrt((cnt*sumX2-sumX*sumX)*(cnt*sumY2-sumY*sumY));
    results.push(den === 0 ? 0 : num/den);
  }
  const bestLag = results.indexOf(Math.max(...results));
  return { correlations: results, bestLag, bestCorr: results[bestLag] };
};

// ═══ MULTI-CANDLE BTC MOMENTUM (looks back N candles, not just 1) ═══
const detectSignals = (btcCandles, threshold, lookback = 3) => {
  const signals = [];
  for (let i = lookback; i < btcCandles.length; i++) {
    const move = (btcCandles[i].close - btcCandles[i - lookback].close) / btcCandles[i - lookback].close * 100;
    if (move > threshold) signals.push({ idx: i, dir: 1, btcMove: move });
    else if (move < -threshold) signals.push({ idx: i, dir: -1, btcMove: move });
  }
  // Deduplicate: min 3 candle gap between signals
  const filtered = [];
  let lastIdx = -10;
  for (const s of signals) {
    if (s.idx - lastIdx >= 3) { filtered.push(s); lastIdx = s.idx; }
  }
  return filtered;
};

const simulateTrades = (altCandles, btcSignals, lag, coinName) => {
  const trades = [];
  const n = altCandles.length;
  const useLag = Math.max(lag, 1); // at least 1 candle
  for (const sig of btcSignals) {
    const entryIdx = sig.idx + 1;
    const exitIdx = entryIdx + useLag;
    if (exitIdx >= n) continue;
    const entry = altCandles[entryIdx].close;
    const exit = altCandles[exitIdx].close;
    const actualMove = (exit - entry) / entry * 100;
    const win = (sig.dir === 1 && actualMove > 0) || (sig.dir === -1 && actualMove < 0);
    trades.push({ coin: coinName, dir: sig.dir, win, pnl: win ? 90 : -100, btcMove: sig.btcMove, altMove: actualMove });
  }
  return trades;
};

const calcStats = (trades) => {
  if (trades.length === 0) return { winRate: 0, roi: 0, trades: 0 };
  const wins = trades.filter(t => t.win).length;
  return {
    winRate: wins / trades.length * 100,
    roi: trades.reduce((a,b) => a + b.pnl, 0) / (trades.length * 100) * 100,
    trades: trades.length
  };
};

// ═══ MAIN SWEEP ═══
const run = async () => {
  const COINS = ['SOL', 'ETH', 'DOGE', 'XRP'];
  const TIMEFRAMES = ['5m', '15m', '1h'];
  const THRESHOLDS = [0.1, 0.2, 0.3, 0.5, 0.7, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0];
  const LOOKBACKS = [2, 3, 5]; // how many candles to measure BTC move over
  const MAX_LAG = 15;
  const DAYS = 14;

  console.log('═══════════════════════════════════════════════════════════');
  console.log(' BTC THRESHOLD SWEEP — Finding the magic number');
  console.log(' "How big must BTC move before alts HAVE to follow?"');
  console.log('═══════════════════════════════════════════════════════════\n');

  const allResults = [];

  for (const tf of TIMEFRAMES) {
    console.log(`\n📡 Fetching ${tf} data...`);
    const btcCandles = await fetchKlines('BTC', tf, DAYS);
    console.log(`   BTC: ${btcCandles.length} candles`);

    const coinData = {};
    for (const coin of COINS) {
      await new Promise(r => setTimeout(r, 200));
      const altCandles = await fetchKlines(coin, tf, DAYS);
      const btcMap = new Map(btcCandles.map(c => [c.t, c]));
      const aligned = altCandles.filter(c => btcMap.has(c.t));
      const btcAligned = aligned.map(c => btcMap.get(c.t));
      coinData[coin] = { aligned, btcAligned };
    }

    for (const lookback of LOOKBACKS) {
      for (const thresh of THRESHOLDS) {
        const signals = detectSignals(btcCandles, thresh, lookback);
        if (signals.length < 3) continue; // too few signals to be meaningful

        let allTrades = [];
        const coinBreakdown = {};

        for (const coin of COINS) {
          const { aligned, btcAligned } = coinData[coin];
          const altRet = returns(aligned);
          const btcRetAligned = returns(btcAligned);
          const corr = crossCorrelation(btcRetAligned, altRet, MAX_LAG);

          const btcTimestamps = btcAligned.map(c => c.t);
          const mappedSignals = signals
            .map(s => {
              const mappedIdx = btcTimestamps.indexOf(btcCandles[s.idx]?.t);
              return mappedIdx >= 0 ? { ...s, idx: mappedIdx } : null;
            })
            .filter(Boolean);

          // Try multiple exit lags to find best
          let bestWinRate = 0, bestLag = 1, bestTrades = [];
          for (let tryLag = 1; tryLag <= Math.min(MAX_LAG, 10); tryLag++) {
            const trades = simulateTrades(aligned, mappedSignals, tryLag, coin);
            const stats = calcStats(trades);
            if (stats.winRate > bestWinRate && trades.length >= 2) {
              bestWinRate = stats.winRate;
              bestLag = tryLag;
              bestTrades = trades;
            }
          }

          allTrades.push(...bestTrades);
          coinBreakdown[coin] = { winRate: bestWinRate, lag: bestLag, trades: bestTrades.length };
        }

        const overall = calcStats(allTrades);
        allResults.push({
          tf, lookback, thresh, 
          winRate: overall.winRate, 
          roi: overall.roi, 
          trades: overall.trades,
          coinBreakdown
        });
      }
    }
  }

  // ═══ SORT BY WIN RATE & DISPLAY TOP RESULTS ═══
  allResults.sort((a, b) => b.winRate - a.winRate);

  console.log('\n\n');
  console.log('╔══════════════════════════════════════════════════════════════════════════════╗');
  console.log('║                    🏆 TOP 20 PARAMETER COMBOS BY WIN RATE                   ║');
  console.log('╠══════════════════════════════════════════════════════════════════════════════╣');
  console.log('║ Rank │ TF   │ Lookbk │ Threshold │ WinRate │   ROI   │ Trades │ Profitable? ║');
  console.log('╠══════════════════════════════════════════════════════════════════════════════╣');

  const top = allResults.slice(0, 20);
  top.forEach((r, i) => {
    const profitable = r.winRate >= 52.6 && r.roi > 0;
    const symbol = profitable ? '🟢 YES' : r.winRate >= 48 ? '🟡 MAYBE' : '🔴 NO';
    console.log(
      `║  ${String(i+1).padStart(2)}  │ ${r.tf.padEnd(4)} │   ${r.lookback}    │   ${r.thresh.toFixed(1).padStart(4)}%   │ ${r.winRate.toFixed(1).padStart(5)}%  │ ${(r.roi >= 0 ? '+' : '') + r.roi.toFixed(1).padStart(5)}%  │   ${String(r.trades).padStart(3)}  │ ${symbol.padEnd(8)}  ║`
    );
  });
  console.log('╚══════════════════════════════════════════════════════════════════════════════╝');

  // ═══ FIND THE MAGIC THRESHOLD ═══
  const profitable = allResults.filter(r => r.winRate >= 52.6 && r.roi > 0 && r.trades >= 5);
  console.log('\n');
  
  if (profitable.length > 0) {
    const best = profitable[0];
    console.log('╔══════════════════════════════════════════════════════════════════════════════╗');
    console.log('║                     🎯 THE MAGIC NUMBER FOUND                               ║');
    console.log('╠══════════════════════════════════════════════════════════════════════════════╣');
    console.log(`║  BTC must move ≥ ${best.thresh}% in ${best.lookback} candles on ${best.tf} timeframe`);
    console.log(`║  → Win Rate: ${best.winRate.toFixed(1)}%  |  ROI: ${best.roi > 0 ? '+' : ''}${best.roi.toFixed(1)}%  |  ${best.trades} trades`);
    console.log('║');
    console.log('║  Per-coin breakdown:');
    for (const [coin, data] of Object.entries(best.coinBreakdown)) {
      console.log(`║    ${coin}: ${data.winRate.toFixed(1)}% win rate, lag ${data.lag} candles, ${data.trades} trades`);
    }
    console.log('╚══════════════════════════════════════════════════════════════════════════════╝');

    // Show all profitable combos
    console.log(`\n✅ Found ${profitable.length} profitable parameter combinations:\n`);
    profitable.forEach((r, i) => {
      console.log(`  ${i+1}. TF=${r.tf}, BTC move ≥${r.thresh}% over ${r.lookback} candles → WR=${r.winRate.toFixed(1)}%, ROI=${r.roi > 0?'+':''}${r.roi.toFixed(1)}%, ${r.trades} trades`);
    });
  } else {
    console.log('╔══════════════════════════════════════════════════════════════════════════════╗');
    console.log('║  💀 NO PROFITABLE THRESHOLD FOUND ACROSS ALL COMBOS                        ║');
    console.log('║  The lead-lag edge has been arbitraged away by bots on these timeframes.    ║');
    console.log('╚══════════════════════════════════════════════════════════════════════════════╝');
    
    // Show closest to profitable
    const closest = allResults.filter(r => r.trades >= 5).slice(0, 5);
    console.log('\nClosest to profitable:');
    closest.forEach((r, i) => {
      console.log(`  ${i+1}. TF=${r.tf}, BTC move ≥${r.thresh}% over ${r.lookback} candles → WR=${r.winRate.toFixed(1)}%, ROI=${r.roi > 0?'+':''}${r.roi.toFixed(1)}%, ${r.trades} trades`);
      for (const [coin, data] of Object.entries(r.coinBreakdown)) {
        console.log(`     ${coin}: ${data.winRate.toFixed(1)}% WR, lag ${data.lag}c, ${data.trades} trades`);
      }
    });
  }

  // ═══ THE BREAKEVEN ANALYSIS ═══
  console.log('\n\n📊 BREAKEVEN ANALYSIS:');
  console.log('   Binary trading pays 90% on win, loses 100% on loss.');
  console.log('   → You need 52.6%+ win rate to breakeven (100/190 = 52.6%)');
  console.log('   → You need 55%+ to actually make meaningful money');
  console.log('   → 60%+ = strong edge, worth trading\n');
};

run().catch(console.error);
