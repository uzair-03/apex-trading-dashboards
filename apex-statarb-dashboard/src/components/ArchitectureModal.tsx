import React from 'react';
import { X, Server, Code2, Database, Zap, ArrowRight, Network } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function ArchitectureModal({ isOpen, onClose }: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#0a0a0a] border border-[#222] rounded-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-4 border-b border-[#222]">
          <h2 className="text-white font-mono flex items-center gap-2">
            <Server className="text-[var(--accent-blue)]" />
            PRODUCTION HFT ARCHITECTURE
          </h2>
          <button onClick={onClose} className="text-[#888] hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto custom-scrollbar">
          <p className="text-[#aaa] font-mono text-sm leading-relaxed mb-6">
            For true lead-lag Statistical Arbitrage, Javascript and Python are conceptually sound but physically too slow for the micro-execution loop. To beat the market, you must split the system into an hourly Data Science engine (Python) and a nanosecond Execution engine (C/C++).
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            
            {/* Component 1: Python */}
            <div className="bg-[#111] border border-[#333] rounded-xl p-5 flex flex-col">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--accent-blue)]/10 flex items-center justify-center text-[var(--accent-blue)]">
                  <Database size={20} />
                </div>
                <div>
                  <h3 className="text-white font-mono text-sm">The Brain</h3>
                  <span className="text-[#888] font-mono text-[10px] uppercase">Python (Pandas/SciPy)</span>
                </div>
              </div>
              <ul className="text-[#aaa] font-mono text-xs space-y-3 flex-1">
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5">1</div>
                  Runs as a Cron Job every 1 HR.
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5">2</div>
                  Calculates Apex Hurst Exponent (validates mean-reversion).
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5">3</div>
                  Calculates Total Least Squares (TLS) to find the exact dynamic Beta.
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5">4</div>
                  Saves Beta and Hurst to a local Redis Memory Cache.
                </li>
              </ul>
            </div>

            {/* Component 2: C++ */}
            <div className="bg-[#111] border border-[#ffaa00]/30 rounded-xl p-5 flex flex-col relative overflow-hidden shadow-[0_0_20px_rgba(255,170,0,0.05)]">
              <div className="absolute top-0 right-0 p-2 opacity-10">
                <Code2 size={100} />
              </div>
              <div className="flex items-center gap-3 mb-4 relative z-10">
                <div className="w-10 h-10 rounded-lg bg-[#ffaa00]/10 flex items-center justify-center text-[#ffaa00]">
                  <Zap size={20} />
                </div>
                <div>
                  <h3 className="text-white font-mono text-sm">The Muscle</h3>
                  <span className="text-[#888] font-mono text-[10px] uppercase">C/C++ or Rust</span>
                </div>
              </div>
              <ul className="text-[#aaa] font-mono text-xs space-y-3 relative z-10 flex-1">
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5 text-[#ffaa00]">&bull;</div>
                  Reads Beta directly from Redis memory in nanoseconds.
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5 text-[#ffaa00]">&bull;</div>
                  Maintains continuous bare-metal WebSocket streams.
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5 text-[#ffaa00]">&bull;</div>
                  Calculates Spread & Z-Score for every tick (No Garbage Collection pauses).
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5 text-[#ffaa00]">&bull;</div>
                  Fires execution orders concurrently instantly via FIX API.
                </li>
              </ul>
            </div>

            {/* Component 3: Exchange */}
            <div className="bg-[#111] border border-[#00ff88]/30 rounded-xl p-5 flex flex-col shadow-[0_0_20px_rgba(0,255,136,0.05)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-[#00ff88]/10 flex items-center justify-center text-[#00ff88]">
                  <Network size={20} />
                </div>
                <div>
                  <h3 className="text-white font-mono text-sm">Target Exchange</h3>
                  <span className="text-[#888] font-mono text-[10px] uppercase">Matching Engine</span>
                </div>
              </div>
              <ul className="text-[#aaa] font-mono text-xs space-y-3 flex-1">
                 <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-[#222] flex items-center justify-center text-[10px] mt-0.5">!</div>
                  <strong className="text-white">Cloud Colocation Rules:</strong>
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-transparent flex items-center justify-center text-[10px] mt-0.5">-</div>
                  Run your script on an AWS EC2 instance in the exact same Data Center block as the exchange API server.
                </li>
                <li className="flex items-start gap-2">
                  <div className="min-w-4 h-4 rounded-full bg-transparent flex items-center justify-center text-[10px] mt-0.5">-</div>
                  Usually AWS Tokyo (ap-northeast-1) or Dublin. Target ping: &lt; 2ms.
                </li>
              </ul>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
