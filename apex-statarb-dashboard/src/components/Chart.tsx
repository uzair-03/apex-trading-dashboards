import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import type { DataPoint } from '../lib/simulator';

interface ChartProps {
  data: DataPoint[];
  leadName?: string;
  lagName?: string;
}

export function LeadLagChart({ data, leadName = 'BTC', lagName = 'ETH' }: ChartProps) {
  return (
    <div className="bg-[#111111] border border-[#222222] p-4 rounded-xl w-full h-[250px] flex flex-col relative overflow-hidden">
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#888] bg-[#1a1a1a] px-2 py-1 rounded">Time Gap Indicator ({leadName} vs {lagName})</span>
        </div>
        <div className="absolute top-4 right-4 z-10 flex items-center gap-3">
            <div className="flex items-center gap-1 font-mono text-[10px] text-[#f7931a] uppercase"><div className="w-2 h-2 rounded-full bg-[#f7931a]"></div> {leadName} (Scaled)</div>
            <div className="flex items-center gap-1 font-mono text-[10px] text-[#00ddff] uppercase"><div className="w-2 h-2 rounded-full bg-[#00ddff]"></div> {lagName}</div>
        </div>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
          <XAxis dataKey="time" hide />
          <YAxis 
            domain={['auto', 'auto']} 
            tick={{ fill: '#666', fontFamily: 'JetBrains Mono', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#111', border: '1px solid #333', fontFamily: 'JetBrains Mono', fontSize: 12, color: '#fff' }}
            formatter={(val: number, name: string) => [val.toFixed(2), name === 'leadScaled' ? `${leadName} (Scaled)` : lagName]}
            labelFormatter={() => ''}
          />
          
          {/* BTC is faster, usually moves first */}
          <Line 
            type="monotone" 
            dataKey="leadScaled" 
            stroke="#f7931a" 
            strokeWidth={1.5} 
            dot={false}
            isAnimationActive={false} 
          />
          {/* Lag follows behind with a lag */}
          <Line 
            type="monotone" 
            dataKey="lag" 
            stroke="#00ddff" 
            strokeWidth={1.5} 
            dot={false}
            isAnimationActive={false} 
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ZScoreChart({ data }: ChartProps) {
  return (
    <div className="bg-[#111111] border border-[#222222] p-4 rounded-xl w-full h-[300px] flex flex-col relative overflow-hidden">
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#888] bg-[#1a1a1a] px-2 py-1 rounded">Z-Score Live Feed</span>
            <div className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse"></div>
        </div>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
          <XAxis dataKey="time" hide />
          <YAxis 
            domain={[-6, 6]} 
            tick={{ fill: '#666', fontFamily: 'JetBrains Mono', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#111', border: '1px solid #333', fontFamily: 'JetBrains Mono', fontSize: 12, color: '#fff' }}
            formatter={(val: number) => [val.toFixed(2), 'Z-Score']}
            labelFormatter={() => ''}
          />
          <ReferenceLine y={3} stroke="#ff3366" strokeDasharray="3 3" strokeOpacity={0.5} />
          <ReferenceLine y={-3} stroke="#00ff88" strokeDasharray="3 3" strokeOpacity={0.5} />
          <ReferenceLine y={0} stroke="#444" />
          
          <Line 
            type="monotone" 
            dataKey="zScore" 
            stroke="#00ddff" 
            strokeWidth={2} 
            dot={false}
            isAnimationActive={false} 
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SpreadChart({ data }: ChartProps) {
    return (
      <div className="bg-[#111111] border border-[#222222] p-4 rounded-xl w-full h-[200px] flex flex-col relative overflow-hidden">
        <div className="absolute top-4 left-4 z-10">
            <span className="font-mono text-xs uppercase tracking-widest text-[#888] bg-[#1a1a1a] px-2 py-1 rounded">Spread Deviation</span>
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="time" hide />
            <YAxis 
              domain={['auto', 'auto']} 
              tick={{ fill: '#555', fontFamily: 'JetBrains Mono', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <Tooltip 
              contentStyle={{ backgroundColor: '#111', border: '1px solid #333', fontFamily: 'JetBrains Mono', fontSize: 12, color: '#fff' }}
              formatter={(val: number) => [val.toFixed(2), 'Spread']}
              labelFormatter={() => ''}
            />
            
            <Line 
              type="monotone" 
              dataKey="spread" 
              stroke="#ffaa00" 
              strokeWidth={1.5} 
              dot={false}
              isAnimationActive={false} 
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }
