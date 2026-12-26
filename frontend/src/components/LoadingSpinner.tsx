import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="min-h-[40vh] flex flex-col items-center justify-center text-slate-400 space-y-3">
      <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
