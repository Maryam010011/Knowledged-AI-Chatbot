import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface AlertBannerProps {
  type: 'error' | 'success';
  message: string;
}

export function AlertBanner({ type, message }: AlertBannerProps) {
  const isError = type === 'error';
  return (
    <div
      role="alert"
      className={`p-4 rounded-xl border text-sm flex items-start space-x-3 ${
        isError
          ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
      ) : (
        <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
      )}
      <span>{message}</span>
    </div>
  );
}
