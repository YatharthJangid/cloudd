// Shared Tailwind class maps for incident severity and status indicators.

export const severityStyles = {
  P1: 'border-red-500/35 bg-red-500/10 text-red-400',
  P2: 'border-orange-500/35 bg-orange-500/10 text-orange-400',
  P3: 'border-amber-500/35 bg-amber-500/10 text-amber-400',
  P4: 'border-sky-500/35 bg-sky-500/10 text-sky-400',
};

export const statusDotStyles = {
  OPEN: 'bg-red-400',
  INVESTIGATING: 'bg-amber-400',
  MITIGATED: 'bg-sky-400',
  RESOLVED: 'bg-emerald-400',
};
