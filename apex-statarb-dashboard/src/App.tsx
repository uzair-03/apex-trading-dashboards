import React, { useState } from 'react';
import { useSimulator, PAIR_CONFIGS, TradingPair } from './lib/simulator';
import { useGeminiBot } from './lib/gemini';
import { MetricCard } from './components/MetricCard';
import { ZScoreChart, SpreadChart, LeadLagChart } from './components/Chart';
import { Play, Square, Activity, DollarSign, BarChart3, AlertTriangle, ShieldAlert, Cpu, ArrowUpRight, ArrowDownRight, Hand, Brain } from 'lucide-react';
import { TradeLog } from './components/TradeLog';
import { ArchitectureModal } from './components/ArchitectureModal';

export default function App() {
  const [uiMode, setUiMode] = useState<'AUTO' | 'MANUAL' | 'GEMINI'>('AUTO');
  const { state, toggleRunning, changePair, executeManualTrade, setRunningStatus, setLeverage, resetAccount, setTimeStop } = useSimulator(uiMode);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const onModeChange = (mode: 'AUTO' | 'MANUAL' | 'GEMINI') => {
    setUiMode(mode);
    if ((mode === 'MANUAL' || mode === 'GEMINI') && state.isRunning) {
      setRunningStatus(false);
    }
  };

  const { isThinking, signal, reasoning } = useGeminiBot(
    state, 
    executeManualTrade, 
    uiMode === 'GEMINI' && state.isRunning
  );

  const hurstColor = state.hurst > 0.45 ? 'text-[#ffaa00]' : 'text-[#00ff88]';
  const zScoreColor = Math.abs(state.zScore) > state.zScoreEntry ? (state.zScore < 0 ? 'text-[#00ff88]' : 'text-[#ff3366]') : 'text-white';

  const currentConfig = PAIR_CONFIGS[state.pair];

  return (
    <div className="min-h-screen p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b border-[var(--border-color)] pb-6">
        <div>
          <h1 className="font-sans text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <Activity className="text-[var(--accent-blue)]" size={28} />
            Apex StatArb
          </h1>
          <p className="font-mono text-sm text-[var(--text-secondary)] mt-1 uppercase tracking-widest flex items-center gap-4">
            <span>Lead-Lag High-Intensity Scalper</span>
            <select 
              value={state.pair}
              onChange={(e) => changePair(e.target.value as TradingPair)}
              className="bg-[var(--panel-bg)] text-[var(--accent-blue)] border border-[var(--border-color)] px-2 py-1 rounded text-xs outline-none hover:border-[var(--accent-blue)] transition-colors focus:ring-1 focus:ring-[var(--accent-blue)] cursor-pointer"
            >
              <option value="BTC/ETH">BTC / ETH PEER</option>
              <option value="BTC/LTC">BTC / LTC PEER</option>
              <option value="BTC/SOL">BTC / SOL PEER</option>
              <option value="BTC/STX">BTC / STX PEER (L2 Beta)</option>
              <option value="BTC/WBTC">BTC / WBTC PEER (Pegged/HFT)</option>
              <option value="BTC/BCH">BTC / BCH PEER (Forks)</option>
              <option value="BTC/BSV">BTC / BSV PEER (Forks)</option>
              <option value="BTC/BTG">BTC / BTG PEER (Legacy Fork)</option>
              <option value="BTC/XEC">BTC / XEC PEER (eCash Fork)</option>
              <option value="BTC/ETC">BTC / ETC PEER (Legacy)</option>
              <option value="USDT/USDC">USDT / USDC (Stablecoin Arb)</option>
            </select>
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex bg-[#111] p-1 rounded-lg border border-[var(--border-color)] shadow-inner">
            <button 
              onClick={() => onModeChange('AUTO')} 
              className={`px-4 py-1.5 text-xs font-mono rounded ${uiMode === 'AUTO' ? 'bg-[#333] text-white shadow-sm' : 'text-[#888] hover:text-white'}`}
            >AUTO BOT</button>
            <button 
              onClick={() => onModeChange('MANUAL')} 
              className={`px-4 py-1.5 text-xs font-mono rounded flex items-center gap-2 ${uiMode === 'MANUAL' ? 'bg-[#333] text-white shadow-sm' : 'text-[#888] hover:text-white'}`}
            ><Hand size={12} /> MANUAL</button>
            <button 
              onClick={() => onModeChange('GEMINI')} 
              className={`px-4 py-1.5 text-xs font-mono rounded flex items-center gap-2 ${uiMode === 'GEMINI' ? 'bg-[#333] text-blue-400 shadow-sm' : 'text-[#888] hover:text-blue-400'}`}
            ><Brain size={12} /> AI AGENT</button>
          </div>

          <div className="flex items-center gap-2 bg-[var(--panel-bg)] border border-[var(--border-color)] px-4 py-2 rounded-lg font-mono text-xs">
            <span className="text-[var(--text-secondary)]">STATUS:</span>
            {uiMode === 'MANUAL' ? (
              <span className="text-[#00ddff] font-bold">MANUAL OVERRIDE</span>
            ) : !state.isRunning ? (
               <span className="text-[#ff3366]">OFFLINE</span>
            ) : uiMode === 'GEMINI' ? (
               <span className="text-blue-400 font-bold flex items-center gap-2">
                 {isThinking ? <><div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce"></div> THINKING</> : 'AWAITING SIGNAL'}
               </span>
            ) : (
               <>
                {!state.isPausedDueToHurst && <span className="text-[var(--accent-green)] flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-[var(--accent-green)] animate-pulse"></div> ACTIVE</span>}
                {state.isPausedDueToHurst && <span className="text-[var(--warning)] flex items-center gap-2"><AlertTriangle size={12}/> PAUSED (HURST &gt; 0.45)</span>}
               </>
            )}
          </div>
          
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest px-4 py-2.5 rounded-lg border border-[#333] hover:border-[var(--accent-blue)] text-[var(--text-secondary)] hover:text-white transition-all bg-[var(--panel-bg)]"
          >
            <Cpu size={14} /> Prod Blueprint
          </button>
          
          {(uiMode === 'AUTO' || uiMode === 'GEMINI') && (
            <button
              onClick={toggleRunning}
              className={`flex items-center gap-2 font-mono text-xs uppercase tracking-widest px-6 py-2.5 rounded-lg border transition-all ${
                state.isRunning 
                  ? 'bg-transparent border-[var(--accent-red)] text-[var(--accent-red)] hover:bg-[var(--accent-red)] hover:text-black' 
                  : uiMode === 'GEMINI' ? 'bg-blue-500 border-blue-500 text-black hover:bg-transparent hover:text-blue-500' : 'bg-[var(--accent-blue)] border-[var(--accent-blue)] text-black hover:bg-transparent hover:text-[var(--accent-blue)]'
              }`}
            >
              {state.isRunning ? <><Square size={14} /> Stop System</> : <><Play size={14} fill="currentColor" /> {uiMode === 'GEMINI' ? 'Initialize AI' : 'Initialize Bot'}</>}
            </button>
          )}

          {uiMode === 'MANUAL' && (
            <div className="flex gap-2">
               <button
                 onClick={() => executeManualTrade('LONG')}
                 disabled={state.inTrade || state.balance <= 0}
                 className={`flex items-center gap-2 font-mono text-xs uppercase tracking-widest px-4 py-2.5 rounded-lg border border-[var(--accent-green)] text-[var(--accent-green)] hover:bg-[var(--accent-green)] hover:text-black transition-all ${state.inTrade ? 'opacity-50 cursor-not-allowed' : ''}`}
               >
                 <ArrowUpRight size={14} /> Long
               </button>
               <button
                 onClick={() => executeManualTrade('SHORT')}
                 disabled={state.inTrade || state.balance <= 0}
                 className={`flex items-center gap-2 font-mono text-xs uppercase tracking-widest px-4 py-2.5 rounded-lg border border-[var(--accent-red)] text-[var(--accent-red)] hover:bg-[var(--accent-red)] hover:text-[white] transition-all ${state.inTrade ? 'opacity-50 cursor-not-allowed' : ''}`}
               >
                 <ArrowDownRight size={14} /> Short
               </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Grid */}
      <main className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {uiMode === 'GEMINI' && (
          <div className="col-span-full mb-2 bg-[#111] border border-blue-500/30 rounded-xl p-4 flex gap-4 items-start shadow-[0_0_20px_rgba(59,130,246,0.05)]">
            <div className="w-8 h-8 rounded bg-blue-500/10 flex items-center justify-center text-blue-400 shrink-0 mt-1">
              <Brain size={16} />
            </div>
            <div>
               <h3 className="font-mono text-xs text-blue-400 mb-1 tracking-widest uppercase flex items-center gap-2">
                 Gemini Experimental Agent
                 {signal !== 'HOLD' && <span className="inline-block font-mono text-[10px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded">Signal: {signal}</span>}
               </h3>
               <p className="font-mono text-sm text-[var(--text-secondary)]">{reasoning}</p>
            </div>
          </div>
        )}

        {/* Left Column - Metrics */}
        <div className="flex flex-col gap-4">
          <div className="p-4 bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-xl mb-2 flex flex-col gap-3">
            <h2 className="font-mono text-[10px] uppercase text-[var(--text-secondary)] tracking-widest border-b border-[var(--border-color)] pb-2 flex justify-between items-center">
              <span>Account Status</span>
              <div className="flex gap-1">
                {[100, 1000].map(bal => (
                  <button key={bal} onClick={() => resetAccount(bal)} className="px-1.5 py-0.5 rounded bg-[#222] hover:bg-[#333] text-[9px] text-[#aaa]">
                    ${bal}
                  </button>
                ))}
              </div>
            </h2>
            <div>
              <div className="flex justify-between font-mono text-xs text-[#888] mb-1">
                <span>Total Balance</span>
                <select 
                  value={state.leverage} 
                  onChange={(e) => setLeverage(Number(e.target.value))}
                  className="bg-[#222] border border-[#333] text-[var(--accent-green)] text-xs rounded px-1 outline-none appearance-none cursor-pointer"
                  disabled={state.inTrade}
                >
                  <option value={1}>1x</option>
                  <option value={3}>3x</option>
                  <option value={5}>5x</option>
                  <option value={10}>10x</option>
                  <option value={20}>20x</option>
                  <option value={50}>50x</option>
                  <option value={100}>100x</option>
                </select>
              </div>
              <div className="font-mono text-3xl font-bold tracking-tighter text-white">${state.balance.toFixed(2)}</div>
            </div>
            
            <div className="flex justify-between font-mono text-xs mt-1 border-t border-[var(--border-color)] pt-3 text-[var(--text-secondary)]">
              <span>Position Size</span>
              <span>${(state.balance * state.leverage).toFixed(2)}</span>
            </div>
          </div>

          <div className="p-4 bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-xl mb-2">
            <h2 className="font-mono text-[10px] uppercase text-[var(--text-secondary)] mb-4 tracking-widest border-b border-[var(--border-color)] pb-2">Macro Calibration (1H)</h2>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between font-mono text-xs text-[#888] mb-1">
                  <span>Hedge Ratio (Beta)</span>
                  <span>TLS Engine</span>
                </div>
                <div className="font-mono text-xl text-white">{state.beta.toFixed(5)}</div>
              </div>
              <div>
                <div className="flex justify-between font-mono text-xs text-[#888] mb-1">
                  <span>Hurst Exponent</span>
                  {state.hurst > 0.45 ? (
                    <span className="text-[var(--warning)] flex items-center gap-1"><ShieldAlert size={10}/> Trending</span>
                  ) : (
                    <span className="text-[#00ff88]">Mean-Rvt</span>
                  )}
                </div>
                <div className={`font-mono text-xl ${hurstColor}`}>{state.hurst.toFixed(4)}</div>
              </div>
            </div>
          </div>

          <MetricCard 
            title={`Lead (${currentConfig.leadName})`} 
            value={`$${state.leadPrice.toFixed(currentConfig.initLead <= 2 ? 4 : 2)}`} 
            icon={<BarChart3 size={16} />}
          />
          <MetricCard 
            title={`Lag (${currentConfig.lagName})`} 
            value={`$${state.lagPrice.toFixed(currentConfig.initLead <= 2 ? 4 : 2)}`} 
            icon={<BarChart3 size={16} />}
          />
          <MetricCard 
            title="Current Spread" 
            value={state.spread.toFixed(4)} 
            subtitle={`${currentConfig.lagName} - (Beta * ${currentConfig.leadName})`}
          />
          <MetricCard 
            title="Live Z-Score" 
            value={state.zScore.toFixed(3)} 
            statusColor={zScoreColor}
          />
        </div>

        {/* Center Column - Charts */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="bg-[var(--panel-bg)] border border-[var(--border-color)] p-4 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--bg-dark)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)]">
                <Activity size={18} />
              </div>
              <div>
                <div className="font-mono text-[10px] text-[var(--text-secondary)] uppercase tracking-widest">Network Analytics</div>
                <div className="font-mono text-sm text-white mt-1">
                  {currentConfig.lagName} Typical Catch-up: <span className="text-[var(--accent-blue)]">{currentConfig.avgLagMs}ms</span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-[10px] text-[var(--text-secondary)] uppercase tracking-widest">Risk Management</div>
              <div className="font-mono text-sm text-[var(--warning)] mt-1 flex items-center justify-end gap-2">
                {uiMode === 'MANUAL' ? (
                  <select 
                    value={state.manualTimeStopMs}
                    onChange={(e) => setTimeStop(Number(e.target.value))}
                    disabled={state.inTrade}
                    className="bg-[#222] border border-[#333] text-[var(--warning)] text-xs rounded px-1 outline-none appearance-none cursor-pointer"
                  >
                    <option value={3000}>3s Absolute Time-Stop</option>
                    <option value={5000}>5s Absolute Time-Stop</option>
                    <option value={8000}>8s Absolute Time-Stop</option>
                    <option value={10000}>10s Absolute Time-Stop</option>
                    <option value={15000}>15s Absolute Time-Stop</option>
                    <option value={20000}>20s Absolute Time-Stop</option>
                  </select>
                ) : 'Z-Stop & 10s Time-Stop'}
              </div>
            </div>
          </div>

          <LeadLagChart data={state.dataHistory} leadName={currentConfig.leadName} lagName={currentConfig.lagName} />
          <ZScoreChart data={state.dataHistory} />
          <SpreadChart data={state.dataHistory} />
          
          <div className="grid grid-cols-2 gap-4 mt-2">
             <div className="bg-[var(--panel-bg)] border border-[var(--border-color)] p-4 rounded-xl flex items-center justify-between">
                <div>
                   <div className="font-mono text-[10px] text-[var(--text-secondary)] uppercase tracking-widest">Entry Threshold</div>
                   <div className="font-mono text-sm text-white mt-1">|Z| &gt; {state.zScoreEntry.toFixed(1)}</div>
                </div>
                <div className="w-8 h-8 rounded-full border border-[var(--border-color)] flex items-center justify-center text-[var(--accent-blue)]">
                    <Activity size={14} />
                </div>
             </div>
             <div className="bg-[var(--panel-bg)] border border-[var(--border-color)] p-4 rounded-xl flex items-center justify-between">
                <div>
                   <div className="font-mono text-[10px] text-[var(--text-secondary)] uppercase tracking-widest">Exit Threshold</div>
                   <div className="font-mono text-sm text-white mt-1">|Z| &lt; {state.zScoreExit.toFixed(1)}</div>
                </div>
                <div className="w-8 h-8 rounded-full border border-[var(--border-color)] flex items-center justify-center text-[#ffaa00]">
                    <Square size={14} />
                </div>
             </div>
          </div>
        </div>

        {/* Right Column - Trade Log & PNL */}
        <div className="flex flex-col gap-4">
          <div className="bg-[var(--panel-bg)] border border-[var(--border-color)] p-5 rounded-xl flex flex-col justify-center shadow-[0_0_40px_rgba(0,221,255,0.05)] relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--accent-blue)] opacity-5 blur-[50px]"></div>
            <span className="font-mono text-xs uppercase tracking-widest text-[#888] mb-2 flex items-center gap-2">
              <DollarSign size={14} /> Total Session Target
            </span>
            <span className={`font-mono text-4xl font-bold tracking-tighter ${state.pnl >= 0 ? 'text-[var(--accent-green)]' : 'text-[var(--accent-red)]'}`}>
              {state.pnl >= 0 ? '+' : '-'}${Math.abs(state.pnl).toFixed(2)}
            </span>
            <div className="mt-2 font-mono text-[10px] text-[#555] uppercase tracking-widest border-t border-[var(--border-color)] pt-3 pb-1">Trades execute in seconds. High Frequency.</div>
          </div>

          <TradeLog trades={state.tradeLog} />
        </div>
      </main>

      <ArchitectureModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
}

