import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Loader2, Save } from 'lucide-react';
import { AlertBanner } from '../components/AlertBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { apiRequest } from '../lib/api';

interface DocumentDetail {
  id: string;
  title: string;
  status: 'processing' | 'ready' | 'failed';
  storage_path: string;
  created_at: string;
  chunkCount: number;
  uploadedBy: { id: string; fullName: string | null; email: string } | null;
}

export function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<'processing' | 'ready' | 'failed'>(
    'ready',
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function loadDoc() {
      if (!id) return;
      try {
        const data = await apiRequest<{ document: DocumentDetail }>(
          `/documents/${id}`,
        );
        setDoc(data.document);
        setTitle(data.document.title);
        setStatus(data.document.status);
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : 'Failed to load document',
        );
      } finally {
        setLoading(false);
      }
    }
    void loadDoc();
  }, [id]);

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(null);

    if (!title.trim()) {
      setError('Document title cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/documents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: title.trim(), status }),
      });
      setSuccess('Document updated and recorded in audit log.');
      setTimeout(() => navigate('/admin'), 1000);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update document',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <Navbar />
      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-10">
        <Link
          to="/admin"
          className="inline-flex items-center space-x-2 text-sm text-emerald-400 hover:text-emerald-300 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Coach Dashboard</span>
        </Link>

        {loading ? (
          <LoadingSpinner label="Loading document details..." />
        ) : !doc ? (
          <AlertBanner type="error" message={error || 'Document not found'} />
        ) : (
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center space-x-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">{doc.title}</h1>
                  <p className="text-xs text-slate-400">
                    Uploaded {new Date(doc.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              <StatusBadge status={doc.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-800/60 border border-white/5 text-sm">
              <div>
                <p className="text-xs text-slate-400">Vector Chunks</p>
                <p className="font-semibold text-white">{doc.chunkCount}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Uploaded By</p>
                <p className="font-semibold text-white">
                  {doc.uploadedBy?.fullName || doc.uploadedBy?.email || 'Coach'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Storage Path</p>
                <p className="font-mono text-xs text-slate-300 truncate">
                  {doc.storage_path}
                </p>
              </div>
            </div>

            {error && <AlertBanner type="error" message={error} />}
            {success && <AlertBanner type="success" message={success} />}

            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label
                  htmlFor="doc-title"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Document Title
                </label>
                <input
                  id="doc-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="doc-status"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5"
                >
                  Status
                </label>
                <select
                  id="doc-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(
                      e.target.value as 'processing' | 'ready' | 'failed',
                    )
                  }
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="ready">ready</option>
                  <option value="processing">processing</option>
                  <option value="failed">failed</option>
                </select>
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
                    <span>Save Changes</span>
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
