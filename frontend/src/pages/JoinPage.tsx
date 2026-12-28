import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { AlertBanner } from '../components/AlertBanner';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../lib/api';
import type { AuthUser } from '../context/AuthContext';

function extractInviteCode(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/\/join\/([^/?#]+)/i);
  if (match?.[1]) {
    return match[1].trim();
  }
  return trimmed;
}

export function JoinPage() {
  const { inviteCode: paramCode } = useParams<{ inviteCode?: string }>();
  const navigate = useNavigate();
  const { setSession } = useAuth();

  const [inviteCode, setInviteCode] = useState(paramCode || '');
  const [academyName, setAcademyName] = useState<string | null>(null);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [codeVerified, setCodeVerified] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifyInviteCode = async (codeToVerify: string) => {
    const code = extractInviteCode(codeToVerify);
    if (!code) return;
    if (code !== codeToVerify.trim()) {
      setInviteCode(code);
    }
    setVerifyingCode(true);
    setError(null);

    try {
      const data = await apiRequest<{ name: string }>(
        `/academy/${encodeURIComponent(code)}`,
      );
      setAcademyName(data.name);
      setCodeVerified(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Invalid or expired invite code',
      );
      setCodeVerified(false);
      setAcademyName(null);
    } finally {
      setVerifyingCode(false);
    }
  };

  useEffect(() => {
    if (paramCode) {
      void verifyInviteCode(paramCode);
    }
  }, [paramCode]);

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCode = extractInviteCode(inviteCode);
    if (!cleanCode) {
      setError('Invite code is required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest<{
        accessToken: string;
        organizationName: string;
        user: AuthUser;
      }>('/auth/join-request', {
        method: 'POST',
        body: JSON.stringify({
          inviteCode: cleanCode,
          email: email.trim(),
          fullName: fullName.trim(),
          password,
        }),
      });

      setSession(data.accessToken, data.user, 'pending');
      navigate(
        `/waiting?email=${encodeURIComponent(email.trim())}&academy=${encodeURIComponent(academyName || data.organizationName || '')}`,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to submit membership request',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <Navbar />
      <div className="flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="inline-flex w-12 h-12 rounded-2xl bg-emerald-600 items-center justify-center text-2xl shadow-lg shadow-emerald-600/30 mb-4">
            🏏
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            Join an Academy
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Enter your coach&apos;s invite code to request academy membership
            and access private AI coaching knowledge.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-slate-900/90 py-8 px-6 shadow-2xl rounded-2xl sm:px-10 border border-white/10">
            {error && (
              <div className="mb-6">
                <AlertBanner type="error" message={error} />
              </div>
            )}

            <form onSubmit={handleJoin} className="space-y-4">
              <div>
                <label
                  htmlFor="join-code"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Academy Invite Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="join-code"
                    type="text"
                    required
                    placeholder="e.g., mcc2026a"
                    value={inviteCode}
                    onChange={(e) => {
                      setInviteCode(e.target.value);
                      setCodeVerified(false);
                    }}
                    className="flex-1 px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => verifyInviteCode(inviteCode)}
                    disabled={verifyingCode || !inviteCode.trim()}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-emerald-400 disabled:opacity-50"
                  >
                    {verifyingCode ? 'Checking...' : 'Verify'}
                  </button>
                </div>
                {codeVerified && academyName && (
                  <p className="mt-2 text-xs text-emerald-400 flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verified Academy: {academyName}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="join-name"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="join-name"
                  type="text"
                  required
                  placeholder="Your Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="join-email"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="join-email"
                  type="email"
                  required
                  placeholder="player@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="join-password"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Create Password
                </label>
                <input
                  id="join-password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-4 flex items-center justify-center space-x-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm shadow-lg transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Join Request</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 text-center text-xs text-slate-400">
              Already registered?{' '}
              <Link
                to="/login"
                className="text-emerald-400 hover:underline font-medium"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
