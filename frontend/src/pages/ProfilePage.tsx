import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Save, UserCheck } from 'lucide-react';
import { AlertBanner } from '../components/AlertBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../lib/api';

interface ProfileData {
  id: string;
  email: string;
  fullName: string | null;
  role: string;
  organizationName: string | null;
  createdAt: string;
}

export function ProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [fullName, setFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await apiRequest<ProfileData>('/users/profile');
        setProfile(data);
        setFullName(data.fullName || '');
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : 'Failed to load profile',
        );
      } finally {
        setLoading(false);
      }
    }
    void loadProfile();
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          ...(newPassword ? { newPassword } : {}),
        }),
      });
      setNewPassword('');
      await refreshUser();
      setSuccess('Profile updated successfully.');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update profile',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <Navbar />
      <main className="max-w-2xl w-full mx-auto px-4 sm:px-6 py-10">
        {loading ? (
          <LoadingSpinner label="Loading profile..." />
        ) : !profile ? (
          <AlertBanner type="error" message={error || 'Profile not found'} />
        ) : (
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Account Profile</h1>
                  <p className="text-xs text-slate-400">{profile.email}</p>
                </div>
              </div>
              <StatusBadge status={profile.role} />
            </div>

            <div className="p-4 rounded-xl bg-slate-800/60 border border-white/5 text-sm flex flex-col sm:flex-row sm:justify-between gap-2">
              <div>
                <span className="text-slate-400">Academy: </span>
                <span className="font-semibold text-white">
                  {profile.organizationName || 'Pending Approval'}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Joined: </span>
                <span className="text-slate-300">
                  {new Date(profile.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            {error && <AlertBanner type="error" message={error} />}
            {success && <AlertBanner type="success" message={success} />}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-password"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  New Password (optional)
                </label>
                <input
                  id="profile-password"
                  type="password"
                  minLength={6}
                  placeholder="Leave blank to keep current password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-semibold"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Update Profile</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
