import React from 'react';
import type { Trade } from '../lib/simulator';
import { ArrowDownRight, ArrowUpRight, TrendingUp } from 'lucide-react';

interface TradeLogProps {
  trades: Trade[];
}

export function TradeLog({ trades }: TradeLogProps) {
  return (
    <div className="bg-[#111111] border border-[#222222] rounded-xl overflow-hidden flex flex-col h-[400px]">
      <div className="p-4 border-b border-[#222222] flex justify-between items-center bg-[#0d0d0d]">
        <h3 className="font-mono text-xs uppercase tracking-widest text-[#888]">Execution Feed</h3>
        <span className="font-mono text-xs text-[#555]">{trades.length} entries</span>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {trades.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[#444] font-mono text-sm">
            Waiting for signals...
          </div>
        ) : (
          trades.map((trade) => (
            <div key={trade.id} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 p-2 rounded hover:bg-[#1a1a1a] transition-colors border-b border-[#1a1a1a] last:border-0">
              <div className={`p-1.5 rounded-md ${trade.type === 'BUY' ? 'bg-[#00ff88]/10 text-[#00ff88]' : 'bg-[#ff3366]/10 text-[#ff3366]'}`}>
                {trade.type === 'BUY' ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-sm text-[#eee]">
                  {trade.type} {trade.size.toFixed(4)} {trade.asset}
                </span>
                <span className="font-mono text-[10px] text-[#666]">
                  {new Date(trade.time).toLocaleTimeString()} · Z-Score: {trade.zScore > 0 ? '+' : ''}{trade.zScore.toFixed(2)}
                </span>
              </div>
              <div className="font-mono text-right flex flex-col">
                <span className="text-sm text-[#ccc]">${trade.price.toFixed(2)}</span>
                {trade.pnl !== undefined && (
                  <span className={`text-xs ${trade.pnl >= 0 ? 'text-[#00ff88]' : 'text-[#ff3366]'}`}>
                    {trade.pnl >= 0 ? '+' : ''}${trade.pnl.toFixed(2)}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
