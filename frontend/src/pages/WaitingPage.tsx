import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  LogOut,
  MessageSquare,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../lib/api';

export function WaitingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUser, logout } = useAuth();

  const email = searchParams.get('email') || user?.email || '';
  const [academyName, setAcademyName] = useState(
    searchParams.get('academy') || '',
  );
  const [status, setStatus] = useState<
    'pending' | 'accepted' | 'rejected' | 'not_found'
  >('pending');
  const [checking, setChecking] = useState(false);

  const checkStatus = useCallback(async () => {
    if (!email) return;
    setChecking(true);
    try {
      const data = await apiRequest<{
        status: 'pending' | 'accepted' | 'rejected' | 'not_found';
        academyName: string | null;
      }>(`/auth/request-status?email=${encodeURIComponent(email)}`);

      setStatus(data.status);
      if (data.academyName) setAcademyName(data.academyName);
      if (data.status === 'accepted') {
        await refreshUser();
        setTimeout(() => navigate('/chat'), 1200);
      }
    } catch {
      // ignore transient polling errors
    } finally {
      setChecking(false);
    }
  }, [email, navigate, refreshUser]);

  useEffect(() => {
    if (!email) return;
    void checkStatus();
    const interval = setInterval(() => void checkStatus(), 8000);
    return () => clearInterval(interval);
  }, [email, checkStatus]);

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <Navbar />
      <div className="flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-slate-900/90 py-10 px-6 shadow-2xl rounded-2xl sm:px-10 border border-white/10 text-center">
            {status === 'pending' && (
              <>
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-6">
                  <Clock className="w-8 h-8 animate-pulse" />
                </div>
                <h1 className="text-2xl font-bold">Request Sent to Coach</h1>
                <p className="mt-3 text-sm text-slate-300">
                  Your request to join{' '}
                  <strong className="text-white">
                    {academyName || 'Cricket Academy'}
                  </strong>{' '}
                  is pending approval.
                </p>
                {email && (
                  <div className="mt-4 p-3 rounded-xl bg-slate-800/80 border border-white/5 text-xs text-slate-400">
                    Registered Email:{' '}
                    <span className="text-emerald-400 font-mono">{email}</span>
                  </div>
                )}
                <div className="mt-8 flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => void checkStatus()}
                    disabled={checking}
                    className="inline-flex items-center space-x-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`}
                    />
                    <span>Check approval status</span>
                  </button>
                </div>
              </>
            )}

            {status === 'accepted' && (
              <>
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-6">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h1 className="text-2xl font-bold">Membership Approved!</h1>
                <p className="mt-3 text-sm text-slate-300">
                  Redirecting you to your private Cricket Coach AI chat...
                </p>
                <Link
                  to="/chat"
                  className="mt-6 inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Open AI Chat</span>
                </Link>
              </>
            )}

            {status === 'rejected' && (
              <>
                <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-6">
                  <XCircle className="w-8 h-8" />
                </div>
                <h1 className="text-2xl font-bold">Request Declined</h1>
                <p className="mt-3 text-sm text-slate-300">
                  The academy coach declined this request. Contact your coach or
                  try another invite code.
                </p>
                <Link
                  to="/join"
                  className="mt-6 inline-block text-xs text-emerald-400 hover:underline"
                >
                  Try another invite code
                </Link>
              </>
            )}

            {status === 'not_found' && (
              <>
                <h1 className="text-xl font-bold">No Request Found</h1>
                <p className="mt-3 text-sm text-slate-400">
                  Submit a join request with an academy invite code first.
                </p>
                <Link
                  to="/join"
                  className="mt-5 inline-block px-4 py-2 rounded-xl bg-emerald-600 text-sm font-semibold"
                >
                  Join an Academy
                </Link>
              </>
            )}

            <div className="mt-8 pt-6 border-t border-white/10">
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center space-x-1.5 text-xs text-slate-400 hover:text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
