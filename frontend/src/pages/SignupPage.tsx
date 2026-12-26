import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import { AlertBanner } from '../components/AlertBanner';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../lib/api';
import type { AuthUser } from '../context/AuthContext';

export function SignupPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();

  const [fullName, setFullName] = useState('');
  const [academyName, setAcademyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!academyName.trim() || !fullName.trim()) {
      setError('Academy name and coach full name are required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest<{
        accessToken: string;
        user: AuthUser;
      }>('/auth/signup-coach', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          academyName: academyName.trim(),
          email: email.trim(),
          password,
        }),
      });

      setSession(data.accessToken, data.user);
      navigate('/admin');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to create academy',
      );
    } finally {
      setLoading(false);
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
            Create Coach Academy
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Register your cricket academy, upload coaching documents, and invite
            players.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-slate-900/90 py-8 px-6 shadow-2xl rounded-2xl sm:px-10 border border-white/10">
            {error && (
              <div className="mb-6">
                <AlertBanner type="error" message={error} />
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label
                  htmlFor="signup-academy"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Academy Name
                </label>
                <input
                  id="signup-academy"
                  type="text"
                  required
                  placeholder="e.g., MCC Elite Cricket Academy"
                  value={academyName}
                  onChange={(e) => setAcademyName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-name"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Coach Full Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  required
                  placeholder="e.g., Coach Gary Kirsten"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Work Email Address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  placeholder="coach@cricketacademy.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Password
                </label>
                <input
                  id="signup-password"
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
                disabled={loading}
                className="w-full mt-4 flex items-center justify-center space-x-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm shadow-lg transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Configuring Academy...</span>
                  </>
                ) : (
                  <>
                    <span>Create Academy & Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 text-center text-xs text-slate-400 space-y-2">
              <div>
                Already have an academy account?{' '}
                <Link
                  to="/login"
                  className="text-emerald-400 hover:underline font-medium"
                >
                  Sign In
                </Link>
              </div>
              <div>
                Looking to join an existing academy as a player?{' '}
                <Link
                  to="/join"
                  className="text-emerald-400 hover:underline font-medium"
                >
                  Join with Invite Code
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
