import React, { useState } from 'react';
import { Shield, X, Cpu, WifiOff } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function PrivacyBadge() {
  const { dict } = useI18n();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-100 border border-border hover:border-border-strong text-zinc-300 hover:text-white transition text-xs font-medium cursor-pointer"
        title={dict.privacy.badgeTitle}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
        <span className="text-[11px]">{dict.privacy.badgeLabel}</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-surface-200 border border-border rounded-xl p-6 shadow-elevated text-zinc-200">
            <button
              onClick={() => setIsOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-surface-100 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-3">
              <div className="p-2 rounded-lg bg-surface-100 border border-border text-zinc-100">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">{dict.privacy.modalTitle}</h3>
                <p className="text-xs text-zinc-400">{dict.privacy.modalSubtitle}</p>
              </div>
            </div>

            <p className="text-xs text-zinc-300 mb-4 leading-relaxed">
              {dict.privacy.modalDesc}
            </p>

            <div className="space-y-2 mb-5 text-xs">
              <div className="p-3 rounded-lg bg-surface-100 border border-border/80 flex items-start gap-2.5">
                <Cpu className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white">{dict.privacy.clientSideTitle}</p>
                  <p className="text-zinc-400 text-[11px] mt-0.5">
                    {dict.privacy.clientSideDesc}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-surface-100 border border-border/80 flex items-start gap-2.5">
                <WifiOff className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white">{dict.privacy.offlineTitle}</p>
                  <p className="text-zinc-400 text-[11px] mt-0.5">
                    {dict.privacy.offlineDesc}
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="w-full py-2 rounded-lg btn-secondary text-xs cursor-pointer"
            >
              {dict.common.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
