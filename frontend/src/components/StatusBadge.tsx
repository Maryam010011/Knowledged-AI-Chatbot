interface StatusBadgeProps {
  status: string;
}

const STYLE_MAP: Record<string, string> = {
  ready: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  accepted: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  admin: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  processing: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  member: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  CREATE: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  UPDATE: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  APPROVE: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  DELETE: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  REJECT: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const style =
    STYLE_MAP[status] || 'bg-slate-700/50 text-slate-300 border-white/10';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}
    >
      {status}
    </span>
  );
}
