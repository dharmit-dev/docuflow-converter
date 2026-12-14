import React, { useEffect, useState } from 'react';
import { FileBox, Home } from 'lucide-react';
import { checkBackendHealth } from '../services/api';

export default function Navbar({ onGoHome, showHomeButton }) {
  const [isOnline, setIsOnline] = useState(null);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      const ok = await checkBackendHealth();
      if (mounted) setIsOnline(ok);
    };
    check();
    const interval = setInterval(check, 15000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 border-b border-slate-200 pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left focus:outline-none group"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm group-hover:bg-indigo-700 transition">
            <FileBox className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-slate-900">
              Docu<span className="text-indigo-600">Flow</span>
            </span>
          </div>
        </button>

        <div className="flex items-center gap-4">
          {/* Backend connection status pill */}
          <div
            className={`hidden sm:flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full border ${
              isOnline === true
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : isOnline === false
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline === true
                  ? 'bg-emerald-500'
                  : isOnline === false
                  ? 'bg-rose-500'
                  : 'bg-slate-400 animate-pulse'
              }`}
            />
            {isOnline === true
              ? 'API Connected'
              : isOnline === false
              ? 'API Offline (Start FastAPI)'
              : 'Checking API...'}
          </div>

          {showHomeButton && (
            <button
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-medium text-slate-700 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 px-3.5 py-2 rounded-lg transition active:scale-[0.98]"
            >
              <Home className="w-4 h-4" />
              All Tools
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
