import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) return;
      return;
    }
    setShowGuide(true);
  };

  const copyAppLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in restricted frames
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="px-2.5 py-1.5 rounded-lg border border-emerald-600/40 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl text-slate-900 dark:text-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="pwa-install-title" className="font-display text-2xl font-bold leading-none">
                    Download Gridiron Legacy 27
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Install for standalone fullscreen play &amp; offline access
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Install on iPhone or iPad (Safari):</p>
                <ol className="list-decimal pl-5 space-y-1.5">
                  <li>Open this app directly in Safari if viewing inside an embedded frame.</li>
                  <li>Tap the <strong>Share</strong> button in the Safari toolbar.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Install on Desktop or Android:</p>
                  <ol className="list-decimal pl-5 space-y-1.5">
                    <li>Open the published app URL directly in Chrome, Edge, or Android Chrome (install prompts are hidden inside embedded frames).</li>
                    <li>Click the <strong>Install</strong> icon in the address bar or open browser menu &rarr; <strong>Install Gridiron Legacy 27</strong> / <strong>Add to Home Screen</strong>.</li>
                  </ol>
                </div>
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Publishing to Google Play Store:</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Once hosted on your public HTTPS domain, package the manifest into a signed Android App Bundle (<span className="font-mono-data">.aab</span>) using PWABuilder or Bubblewrap CLI to submit to Google Play Console.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={copyAppLink}
                className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Link Copied' : 'Copy App Link'}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
