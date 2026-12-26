import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, MessageSquare, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className="border-b border-white/10 bg-slate-900/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center font-bold text-white shadow-lg shadow-emerald-600/30">
            🏏
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-white">
              Cricket Coach AI
            </span>
            <span className="hidden sm:inline-block ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              RAG Knowledge Base
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center space-x-3">
          {!user ? (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-slate-300 hover:text-white px-3 py-2"
              >
                Sign In
              </Link>
              <Link
                to="/join"
                className="text-sm font-medium text-emerald-400 hover:text-emerald-300 px-3 py-2"
              >
                Join Academy
              </Link>
              <Link
                to="/signup"
                className="text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg shadow-md transition-all"
              >
                Create an Academy
              </Link>
            </>
          ) : (
            <>
              {user.organizationId && (
                <Link
                  to="/chat"
                  className="inline-flex items-center space-x-1.5 text-sm font-medium text-slate-300 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5"
                >
                  <MessageSquare className="w-4 h-4 text-emerald-400" />
                  <span>AI Chat</span>
                </Link>
              )}
              {user.role === 'admin' && (
                <Link
                  to="/admin"
                  className="inline-flex items-center space-x-1.5 text-sm font-medium text-slate-300 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Coach Dashboard</span>
                </Link>
              )}
              <Link
                to="/profile"
                className="inline-flex items-center space-x-1.5 text-sm font-medium text-slate-300 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5"
              >
                <User className="w-4 h-4 text-slate-400" />
                <span>{user.fullName || user.email}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center space-x-1.5 text-sm font-medium text-rose-300 hover:text-rose-200 px-3 py-2 rounded-lg hover:bg-rose-500/10"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2 rounded-lg text-slate-300 hover:bg-white/10"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-slate-900 px-4 py-3 space-y-2">
          {!user ? (
            <>
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm text-slate-200"
              >
                Sign In
              </Link>
              <Link
                to="/join"
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm text-emerald-400"
              >
                Join Academy
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-semibold text-emerald-300"
              >
                Create an Academy
              </Link>
            </>
          ) : (
            <>
              {user.organizationId && (
                <Link
                  to="/chat"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-sm text-slate-200"
                >
                  AI Chat
                </Link>
              )}
              {user.role === 'admin' && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-sm text-slate-200"
                >
                  Coach Dashboard
                </Link>
              )}
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm text-slate-200"
              >
                Profile ({user.fullName || user.email})
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void handleLogout();
                }}
                className="block w-full text-left py-2 text-sm text-rose-300"
              >
                Logout
              </button>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
