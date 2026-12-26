import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';

export function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-950 to-emerald-950 text-white">
      <Navbar />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 text-center">
        <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-6">
          <ShieldCheck className="w-4 h-4" />
          <span>Strict Domain-Restricted RAG</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-tight sm:leading-none">
          Coaching Intelligence, Grounded in{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300">
            Your Academy&apos;s Knowledge
          </span>
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed">
          A private, multi-tenant AI coaching assistant for cricket academies.
          Answers exclusively from verified coach-uploaded documents, research,
          and technique drills.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/signup"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-7 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-base shadow-xl shadow-emerald-900/40 transition-all"
          >
            <span>Create an Academy (Coach)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/join"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-7 py-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-emerald-500/30 text-emerald-300 font-semibold text-base transition-all"
          >
            <span>Join an Academy (Member)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mt-4">
          <span className="text-xs text-slate-400">
            Already have an account?{' '}
            <Link
              to="/login"
              className="text-emerald-400 hover:underline font-medium"
            >
              Sign In here
            </Link>
          </span>
        </div>

        <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              Zero Hallucination Guardrail
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              If technique information is not in the coach&apos;s uploaded
              materials or the question is outside cricket, the bot strictly
              declines.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-4">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              Coach Document Management
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Upload batting biomechanics, bowling analysis, fielding guides,
              and academy drills. Processed into dense vector chunks in
              PostgreSQL.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
              <UserCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              Invite-Only Academy Members
            </h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Coaches share unique invite codes. Prospective players register
              and wait for coach approval before accessing private chat.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
