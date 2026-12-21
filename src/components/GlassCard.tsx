import React from 'react';
import '../glass-card.css';

type GlassCardProps = {
  children: React.ReactNode;
  className?: string;
  live?: boolean;
  blur?: number;
  tint?: number;
};

/**
 * Clear liquid-glass surface. The dashboard currently mounts its legacy KPI
 * markup into a host node, so this wrapper supplies a styling context while
 * the CSS targets only the dashboard cards inside that host.
 */
export function GlassCard({
  children,
  className = '',
  live = false,
  blur = 0,
  tint = 0.3,
}: GlassCardProps) {
  return (
    <div
      className={`glass-card-context ${className}`.trim()}
      data-live={live ? 'true' : 'false'}
      style={{
        '--glass-blur': `${Math.max(0, blur)}px`,
        '--glass-tint': String(Math.max(0, Math.min(1, tint))),
      } as React.CSSProperties}
    >
      {children}
    </div>
  );
}
