import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  Edit2,
  FileText,
  Loader2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertBanner } from '../components/AlertBanner';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../lib/api';

interface ChatSource {
  documentTitle: string;
  chunkIndex?: number;
  similarity: string;
  excerpt: string;
}

interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  similarity?: number;
}

interface ConversationItem {
  id: string;
  title: string | null;
  createdAt: string;
}

export function ChatPage() {
  const { user } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<
    string | null
  >(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSources, setActiveSources] = useState<Record<number, boolean>>(
    {},
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Rename conversation state
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Native Web Speech API voice input
  const recognitionRef = useRef<any>(null);
  const [isSpeechSupported, setIsSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRec) {
      setIsSpeechSupported(true);
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputMessage(transcript);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      recognitionRef.current = rec;
    }
    return () => {
      recognitionRef.current?.stop?.();
    };
  }, []);

  const handleToggleListening = () => {
    if (!recognitionRef.current) return;
    if (listening) {
      recognitionRef.current.stop();
      setListening(false);
    } else {
      setListening(true);
      recognitionRef.current.start();
    }
  };

  const fetchConversations = useCallback(async () => {
    try {
      const data = await apiRequest<{ conversations: ConversationItem[] }>(
        '/conversations',
      );
      setConversations(data.conversations || []);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load conversations',
      );
    }
  }, []);

  useEffect(() => {
    void fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const loadConversation = async (convId: string) => {
    setError(null);
    setCurrentConversationId(convId);
    setSidebarOpen(false);
    try {
      const data = await apiRequest<{ messages: ChatMessage[] }>(
        `/conversations?conversationId=${encodeURIComponent(convId)}`,
      );
      setMessages(data.messages || []);
      setActiveSources({});
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load messages',
      );
    }
  };

  const handleNewChat = () => {
    setCurrentConversationId(null);
    setMessages([]);
    setActiveSources({});
    setError(null);
    setSidebarOpen(false);
  };

  const handleRenameConversation = async (convId: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    try {
      await apiRequest(`/conversations/${convId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: trimmed }),
      });
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, title: trimmed } : c)),
      );
      setEditingConvId(null);
      setEditingTitle('');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to rename conversation',
      );
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      await apiRequest(`/conversations/${convId}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (currentConversationId === convId) {
        handleNewChat();
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete conversation',
      );
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputMessage.trim();
    if (!trimmed || sending) return;

    setError(null);
    setInputMessage('');
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setSending(true);

    try {
      const data = await apiRequest<{
        reply: string;
        conversationId: string;
        sources: ChatSource[];
        similarity: number;
      }>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          conversationId: currentConversationId || undefined,
        }),
      });

      if (!currentConversationId && data.conversationId) {
        setCurrentConversationId(data.conversationId);
        void fetchConversations();
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          sources: data.sources,
          similarity: data.similarity,
        },
      ]);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to get coaching response',
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <Navbar />

      <div className="flex-1 flex overflow-hidden relative max-w-7xl w-full mx-auto">
        {/* Mobile Sidebar Toggle */}
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          className="md:hidden fixed bottom-20 left-4 z-40 p-3 rounded-full bg-emerald-600 text-white shadow-lg"
          aria-label="Toggle conversations sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Conversations Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } md:translate-x-0 fixed md:static inset-y-16 left-0 z-30 w-72 bg-slate-900 border-r border-white/10 flex flex-col transition-transform duration-200`}
        >
          <div className="p-4 border-b border-white/10">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>New Coaching Chat</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                No conversations yet. Ask a cricket coaching question!
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-sm cursor-pointer transition-colors ${
                    currentConversationId === conv.id
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {editingConvId === conv.id ? (
                    <div className="flex items-center space-x-1.5 flex-1">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            void handleRenameConversation(conv.id);
                          } else if (e.key === 'Escape') {
                            setEditingConvId(null);
                          }
                        }}
                        aria-label="Rename conversation"
                        autoFocus
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-slate-800 border border-emerald-500/40 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameConversation(conv.id)}
                        aria-label="Save conversation name"
                        className="p-1 text-emerald-400 hover:text-emerald-300"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingConvId(null)}
                        aria-label="Cancel rename"
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void loadConversation(conv.id)}
                        className="flex items-center space-x-2.5 flex-1 text-left truncate"
                      >
                        <MessageSquare className="w-4 h-4 flex-shrink-0 text-slate-400" />
                        <span className="truncate">
                          {conv.title || 'Coaching Session'}
                        </span>
                      </button>
                      <div className="flex items-center space-x-0.5 opacity-0 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingConvId(conv.id);
                            setEditingTitle(conv.title || '');
                          }}
                          aria-label="Rename conversation"
                          className="p-1 text-slate-400 hover:text-emerald-400"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteConversation(conv.id)}
                          aria-label="Delete conversation"
                          className="p-1 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="p-4 border-t border-white/10 text-xs text-slate-400">
            Academy:{' '}
            <span className="text-emerald-400 font-medium">
              {user?.organization?.name || 'Verified Member'}
            </span>
          </div>
        </aside>

        {/* Main Chat Area */}
        <section className="flex-1 flex flex-col min-w-0 h-[calc(100vh-4rem)]">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {error && <AlertBanner type="error" message={error} />}

            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-12">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-4">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">
                  Cricket Coach AI Assistant
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Ask questions about batting biomechanics, bowling seam
                  position, fielding drills, or fitness — grounded strictly in
                  your coach&apos;s uploaded documents.
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-3xl rounded-2xl px-5 py-3.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 border border-white/10 text-slate-200'
                    }`}
                  >
                    <div className="prose prose-invert prose-sm max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    </div>

                    {msg.role === 'assistant' &&
                      msg.sources &&
                      msg.sources.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSources((prev) => ({
                                ...prev,
                                [idx]: !prev[idx],
                              }))
                            }
                            className="inline-flex items-center space-x-1.5 text-xs text-emerald-400 hover:text-emerald-300"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>
                              {msg.sources.length} Coaching Source
                              {msg.sources.length > 1 ? 's' : ''}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 transition-transform ${
                                activeSources[idx] ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {activeSources[idx] && (
                            <div className="mt-2 space-y-2">
                              {msg.sources.map((src, sIdx) => (
                                <div
                                  key={sIdx}
                                  className="p-2.5 rounded-xl bg-slate-800/80 border border-white/5 text-xs"
                                >
                                  <div className="flex justify-between text-emerald-300 font-medium mb-1">
                                    <span>{src.documentTitle}</span>
                                    <span>{src.similarity}% match</span>
                                  </div>
                                  <p className="text-slate-400">{src.excerpt}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="bg-slate-900 border border-white/10 rounded-2xl px-5 py-3.5 flex items-center space-x-2 text-sm text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>Searching academy knowledge base...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="p-4 border-t border-white/10 bg-slate-900/60"
          >
            <div className="flex gap-3 max-w-4xl mx-auto">
              <label htmlFor="chat-input" className="sr-only">
                Ask a cricket coaching question
              </label>
              <input
                id="chat-input"
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder={
                  listening
                    ? 'Listening... speak your cricket question'
                    : 'Ask about batting stance, fast bowling seam, or academy drills...'
                }
                className="flex-1 px-4 py-3 bg-slate-800/80 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {isSpeechSupported && (
                <button
                  type="button"
                  onClick={handleToggleListening}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  className={`px-3.5 py-3 rounded-xl border text-sm flex items-center justify-center transition-colors ${
                    listening
                      ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                      : 'bg-slate-800 border-white/10 text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="submit"
                disabled={sending || !inputMessage.trim()}
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm flex items-center space-x-2"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
