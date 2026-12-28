import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Check,
  CheckCircle,
  Copy,
  Edit3,
  FileText,
  History,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { AlertBanner } from '../components/AlertBanner';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Navbar } from '../components/Navbar';
import { SearchFilterBar } from '../components/SearchFilterBar';
import { StatusBadge } from '../components/StatusBadge';
import { useDebounce } from '../hooks/useDebounce';
import { apiRequest } from '../lib/api';

type AdminTab =
  | 'documents'
  | 'pending'
  | 'history'
  | 'members'
  | 'invite'
  | 'audit';

interface DocItem {
  id: string;
  title: string;
  status: string;
  created_at: string;
  chunkCount: number;
}

interface InviteItem {
  id: string;
  email: string;
  fullName: string | null;
  status: string;
  requestedAt: string;
  reviewedAt: string | null;
}

interface MemberItem {
  id: string;
  full_name: string;
  email: string;
  role: string;
  created_at: string;
  conversationCount: number;
}

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
  actor: { email: string; fullName: string | null; role: string } | null;
}

export function AdminPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('documents');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Documents
  const [documents, setDocuments] = useState<DocItem[]>([]);
  const [docSearch, setDocSearch] = useState('');
  const [docStatusFilter, setDocStatusFilter] = useState('all');
  const debouncedDocSearch = useDebounce(docSearch, 300);
  const [uploading, setUploading] = useState(false);
  const [processingDocs, setProcessingDocs] = useState<
    Record<string, { processed: number; total: number }>
  >({});

  // Invites
  const [pendingRequests, setPendingRequests] = useState<InviteItem[]>([]);
  const [inviteHistory, setInviteHistory] = useState<InviteItem[]>([]);
  const [historyFilter, setHistoryFilter] = useState('all');
  const [processingInviteId, setProcessingInviteId] = useState<string | null>(
    null,
  );

  // Members
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const debouncedMemberSearch = useDebounce(memberSearch, 300);

  // Invite Code
  const [org, setOrg] = useState<{ name: string; inviteCode: string } | null>(
    null,
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [regeneratingCode, setRegeneratingCode] = useState(false);

  // Audit Trail
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);
  const [auditAction, setAuditAction] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const debouncedAuditSearch = useDebounce(auditSearch, 300);

  const fetchDocuments = useCallback(async () => {
    const params = new URLSearchParams();
    if (debouncedDocSearch) params.set('search', debouncedDocSearch);
    if (docStatusFilter !== 'all') params.set('status', docStatusFilter);
    const data = await apiRequest<{ documents: DocItem[] }>(
      `/documents?${params.toString()}`,
    );
    setDocuments(data.documents || []);
  }, [debouncedDocSearch, docStatusFilter]);

  const fetchPendingRequests = useCallback(async () => {
    const data = await apiRequest<{ requests: InviteItem[] }>(
      '/admin/invites?status=pending',
    );
    setPendingRequests(data.requests || []);
  }, []);

  const fetchInviteHistory = useCallback(async () => {
    const data = await apiRequest<{ requests: InviteItem[] }>(
      '/admin/invites?status=history',
    );
    setInviteHistory(data.requests || []);
  }, []);

  const fetchMembers = useCallback(async () => {
    const params = new URLSearchParams();
    if (debouncedMemberSearch) params.set('search', debouncedMemberSearch);
    const data = await apiRequest<{ members: MemberItem[] }>(
      `/admin/members?${params.toString()}`,
    );
    setMembers(data.members || []);
  }, [debouncedMemberSearch]);

  const fetchOrgDetails = useCallback(async () => {
    const data = await apiRequest<{ name: string; inviteCode: string }>(
      '/admin/invite-code',
    );
    setOrg(data);
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    const params = new URLSearchParams();
    if (auditAction !== 'all') params.set('action', auditAction);
    if (debouncedAuditSearch) params.set('search', debouncedAuditSearch);
    const data = await apiRequest<{ logs: AuditItem[] }>(
      `/audit-logs?${params.toString()}`,
    );
    setAuditLogs(data.logs || []);
  }, [auditAction, debouncedAuditSearch]);

  useEffect(() => {
    async function loadAll() {
      try {
        await Promise.all([
          fetchDocuments(),
          fetchPendingRequests(),
          fetchInviteHistory(),
          fetchMembers(),
          fetchOrgDetails(),
          fetchAuditLogs(),
        ]);
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : 'Failed to load dashboard',
        );
      } finally {
        setLoading(false);
      }
    }
    void loadAll();
  }, [
    fetchDocuments,
    fetchPendingRequests,
    fetchInviteHistory,
    fetchMembers,
    fetchOrgDetails,
    fetchAuditLogs,
  ]);

  const continueBatchProcessing = async (
    docId: string,
    initialProcessed: number,
    total: number,
  ) => {
    let processed = initialProcessed;
    let done = processed >= total;

    while (!done) {
      const res = await apiRequest<{
        done: boolean;
        processedChunks: number;
        totalChunks: number;
      }>('/documents/process-batch', {
        method: 'POST',
        body: JSON.stringify({ documentId: docId, batchSize: 5 }),
      });
      processed = res.processedChunks;
      done = res.done;
      setProcessingDocs((prev) => ({
        ...prev,
        [docId]: { processed, total: res.totalChunks },
      }));
    }

    setProcessingDocs((prev) => {
      const copy = { ...prev };
      delete copy[docId];
      return copy;
    });
    await fetchDocuments();
    await fetchAuditLogs();
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccess(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const data = await apiRequest<{
        document: {
          id: string;
          title: string;
          done: boolean;
          processedChunks: number;
          totalChunks: number;
        };
      }>('/documents/upload', {
        method: 'POST',
        body: formData,
      });

      await fetchDocuments();
      await fetchAuditLogs();

      if (!data.document.done) {
        setProcessingDocs((prev) => ({
          ...prev,
          [data.document.id]: {
            processed: data.document.processedChunks,
            total: data.document.totalChunks,
          },
        }));
        void continueBatchProcessing(
          data.document.id,
          data.document.processedChunks,
          data.document.totalChunks,
        );
      }

      setSuccess(`Uploaded "${data.document.title}" successfully.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (docId: string, title: string) => {
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/documents/${docId}`, { method: 'DELETE' });
      setSuccess(`Deleted "${title}".`);
      await Promise.all([fetchDocuments(), fetchAuditLogs()]);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete document',
      );
    }
  };

  const handleRetryDoc = async (docId: string) => {
    setError(null);
    try {
      const res = await apiRequest<{
        done: boolean;
        processedChunks: number;
        totalChunks: number;
      }>('/documents/retry', {
        method: 'POST',
        body: JSON.stringify({ documentId: docId }),
      });
      await fetchDocuments();
      if (!res.done) {
        void continueBatchProcessing(
          docId,
          res.processedChunks,
          res.totalChunks,
        );
      }
      await fetchAuditLogs();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    }
  };

  const handleReviewInvite = async (
    requestId: string,
    action: 'accept' | 'reject',
  ) => {
    setError(null);
    setSuccess(null);
    setProcessingInviteId(requestId);
    try {
      await apiRequest('/admin/invites/review', {
        method: 'POST',
        body: JSON.stringify({ requestId, action }),
      });
      setSuccess(
        `Request ${action === 'accept' ? 'approved' : 'rejected'} successfully.`,
      );
      await Promise.all([
        fetchPendingRequests(),
        fetchInviteHistory(),
        fetchMembers(),
        fetchAuditLogs(),
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to review invite');
    } finally {
      setProcessingInviteId(null);
    }
  };

  const handleRegenerateCode = async () => {
    setRegeneratingCode(true);
    setError(null);
    try {
      const data = await apiRequest<{ inviteCode: string }>(
        '/admin/invite-code/regenerate',
        { method: 'POST' },
      );
      setOrg((prev) =>
        prev ? { ...prev, inviteCode: data.inviteCode } : null,
      );
      await fetchAuditLogs();
      setSuccess('Academy invite code regenerated.');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to regenerate code',
      );
    } finally {
      setRegeneratingCode(false);
    }
  };

  const copyInviteLink = () => {
    if (!org?.inviteCode) return;
    const link = `${window.location.origin}/join/${org.inviteCode}`;
    void navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyInviteCodeOnly = () => {
    if (!org?.inviteCode) return;
    void navigator.clipboard.writeText(org.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const filteredHistory = inviteHistory.filter((item) =>
    historyFilter === 'all' ? true : item.status === historyFilter,
  );

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof BookOpen;
    badge?: number;
  }> = [
    { id: 'documents', label: 'Documents', icon: BookOpen },
    {
      id: 'pending',
      label: 'Pending Invites',
      icon: UserCheck,
      badge: pendingRequests.length,
    },
    { id: 'history', label: 'Invite History', icon: History },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'invite', label: 'Invite Code', icon: Link2 },
    { id: 'audit', label: 'Audit Trail', icon: Activity },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <Navbar />
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">
              {org?.name || 'Coach Academy Dashboard'}
            </h1>
            <p className="text-sm text-slate-400">
              Manage coaching knowledge PDFs, player approvals, and audit logs.
            </p>
          </div>
          <Link
            to="/chat"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold"
          >
            Open AI Chat Assistant
          </Link>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs bg-amber-500 text-slate-950 font-bold">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {error && <AlertBanner type="error" message={error} />}
        {success && <AlertBanner type="success" message={success} />}

        {loading ? (
          <LoadingSpinner label="Loading coach dashboard..." />
        ) : (
          <>
            {/* DOCUMENTS TAB */}
            {activeTab === 'documents' && (
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-4 rounded-2xl border border-white/10">
                  <div className="flex-1">
                    <SearchFilterBar
                      search={docSearch}
                      onSearchChange={setDocSearch}
                      searchPlaceholder="Search coaching documents by title..."
                      filterValue={docStatusFilter}
                      onFilterChange={setDocStatusFilter}
                      filterOptions={[
                        { label: 'All Statuses', value: 'all' },
                        { label: 'Ready', value: 'ready' },
                        { label: 'Processing', value: 'processing' },
                        { label: 'Failed', value: 'failed' },
                      ]}
                    />
                  </div>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={(e) => void handleFileUpload(e)}
                      className="hidden"
                      id="pdf-upload-input"
                    />
                    <label
                      htmlFor="pdf-upload-input"
                      className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold cursor-pointer"
                    >
                      {uploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>
                        {uploading ? 'Uploading PDF...' : 'Upload Coaching PDF'}
                      </span>
                    </label>
                  </div>
                </div>

                {documents.length === 0 ? (
                  <div className="bg-slate-900 border border-white/10 rounded-2xl p-10 text-center text-slate-400 text-sm">
                    No documents match your filter. Upload a cricket coaching
                    PDF to populate the RAG knowledge base.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {documents.map((doc) => {
                      const prog = processingDocs[doc.id];
                      return (
                        <div
                          key={doc.id}
                          className="bg-slate-900 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="flex items-start space-x-3">
                            <FileText className="w-5 h-5 text-emerald-400 mt-0.5 flex-shrink-0" />
                            <div>
                              <Link
                                to={`/documents/${doc.id}`}
                                className="font-semibold text-white hover:text-emerald-400"
                              >
                                {doc.title}
                              </Link>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-400">
                                <StatusBadge status={doc.status} />
                                <span>{doc.chunkCount} chunks</span>
                                <span>
                                  {new Date(
                                    doc.created_at,
                                  ).toLocaleDateString()}
                                </span>
                              </div>
                              {prog && (
                                <p className="text-xs text-amber-300 mt-1">
                                  Embedding chunks: {prog.processed} /{' '}
                                  {prog.total}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Link
                              to={`/documents/${doc.id}`}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Details / Edit</span>
                            </Link>
                            {doc.status === 'failed' && (
                              <button
                                type="button"
                                onClick={() => void handleRetryDoc(doc.id)}
                                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 text-xs"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Retry</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteDoc(doc.id, doc.title)
                              }
                              aria-label={`Delete ${doc.title}`}
                              className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* PENDING INVITES TAB */}
            {activeTab === 'pending' && (
              <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-semibold">
                  Pending Player Join Requests
                </h2>
                {pendingRequests.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No pending join requests right now.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pendingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 rounded-xl bg-slate-800/60 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            {req.fullName || 'Prospective Player'}
                          </p>
                          <p className="text-xs text-slate-400">{req.email}</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            disabled={processingInviteId === req.id}
                            onClick={() =>
                              void handleReviewInvite(req.id, 'accept')
                            }
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold"
                          >
                            <CheckCircle className="w-4 h-4" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingInviteId === req.id}
                            onClick={() =>
                              void handleReviewInvite(req.id, 'reject')
                            }
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-xs font-semibold"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* INVITE HISTORY TAB */}
            {activeTab === 'history' && (
              <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Invite History</h2>
                  <select
                    value={historyFilter}
                    onChange={(e) => setHistoryFilter(e.target.value)}
                    aria-label="Filter invite history"
                    className="px-3 py-1.5 bg-slate-800 border border-white/10 rounded-xl text-xs text-white"
                  >
                    <option value="all">All</option>
                    <option value="accepted">Accepted</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                {filteredHistory.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No reviewed invite requests found.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {filteredHistory.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl bg-slate-800/60 border border-white/5 flex items-center justify-between text-sm"
                      >
                        <div>
                          <span className="font-medium text-white">
                            {item.fullName || item.email}
                          </span>
                          <span className="ml-2 text-xs text-slate-400">
                            ({item.email})
                          </span>
                        </div>
                        <StatusBadge status={item.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MEMBERS TAB */}
            {activeTab === 'members' && (
              <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 space-y-4">
                <SearchFilterBar
                  search={memberSearch}
                  onSearchChange={setMemberSearch}
                  searchPlaceholder="Search academy members by name or email..."
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-slate-400 uppercase border-b border-white/10">
                      <tr>
                        <th className="py-3 pr-4">Name</th>
                        <th className="py-3 pr-4">Email</th>
                        <th className="py-3 pr-4">Role</th>
                        <th className="py-3">Conversations</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td className="py-3 pr-4 font-medium">
                            {m.full_name}
                          </td>
                          <td className="py-3 pr-4 text-slate-400">
                            {m.email}
                          </td>
                          <td className="py-3 pr-4">
                            <StatusBadge status={m.role} />
                          </td>
                          <td className="py-3 text-slate-300">
                            {m.conversationCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* INVITE CODE TAB */}
            {activeTab === 'invite' && org && (
              <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 max-w-xl space-y-4">
                <h2 className="text-lg font-semibold">Academy Invite Code</h2>
                <p className="text-sm text-slate-400">
                  Share this code or link with players so they can request
                  membership.
                </p>
                <div className="p-4 rounded-xl bg-slate-800 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="font-mono text-xl font-bold text-emerald-400">
                    {org.inviteCode}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={copyInviteCodeOnly}
                      className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold"
                    >
                      {copiedCode ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedCode ? 'Copied Code!' : 'Copy Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={copyInviteLink}
                      className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold"
                    >
                      {copiedLink ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedLink ? 'Copied Link!' : 'Copy Join Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRegenerateCode()}
                      disabled={regeneratingCode}
                      className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${regeneratingCode ? 'animate-spin' : ''}`}
                      />
                      <span>Regenerate</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* AUDIT TRAIL TAB */}
            {activeTab === 'audit' && (
              <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold">
                      Server-Side Activity Audit Trail
                    </h2>
                    <p className="text-xs text-slate-400">
                      Every create, update, delete, and approval action is
                      recorded with actor and timestamp.
                    </p>
                  </div>
                </div>

                <SearchFilterBar
                  search={auditSearch}
                  onSearchChange={setAuditSearch}
                  searchPlaceholder="Search audit logs by actor email, entity, or summary..."
                  filterValue={auditAction}
                  onFilterChange={setAuditAction}
                  filterOptions={[
                    { label: 'All Actions', value: 'all' },
                    { label: 'CREATE', value: 'CREATE' },
                    { label: 'UPDATE', value: 'UPDATE' },
                    { label: 'DELETE', value: 'DELETE' },
                    { label: 'APPROVE', value: 'APPROVE' },
                    { label: 'REJECT', value: 'REJECT' },
                  ]}
                />

                {auditLogs.length === 0 ? (
                  <p className="text-sm text-slate-400 py-4">
                    No audit entries found.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs text-slate-400 uppercase border-b border-white/10">
                        <tr>
                          <th className="py-3 pr-4">Timestamp</th>
                          <th className="py-3 pr-4">Actor</th>
                          <th className="py-3 pr-4">Action</th>
                          <th className="py-3 pr-4">Entity</th>
                          <th className="py-3">Summary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {auditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-3 pr-4 text-xs text-slate-400 whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-300">
                              {log.actor?.email || 'System'}
                            </td>
                            <td className="py-3 pr-4">
                              <StatusBadge status={log.action} />
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-300">
                              {log.entityType}
                            </td>
                            <td className="py-3 text-slate-200">
                              {log.summary}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
