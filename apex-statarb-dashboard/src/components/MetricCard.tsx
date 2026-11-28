import React from 'react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  statusColor?: string; // e.g. text-accent-green
  icon?: React.ReactNode;
}

export function MetricCard({ title, value, subtitle, statusColor, icon }: MetricCardProps) {
  return (
    <div className="bg-[#111111] border border-[#222222] p-4 rounded-xl flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.2)]">
      <div className="flex justify-between items-start mb-2">
        <span className="font-mono text-xs uppercase text-[#888888] tracking-widest">{title}</span>
        {icon && <span className="text-[#666666]">{icon}</span>}
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`font-mono text-2xl font-semibold tracking-tight ${statusColor || 'text-white'}`}>
          {value}
        </span>
        {subtitle && (
          <span className="font-mono text-xs text-[#666666]">{subtitle}</span>
        )}
      </div>
    </div>
  );
}
