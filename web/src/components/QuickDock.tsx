import React, { useEffect, useState } from 'react';
import {
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Minimize,
  Layers,
  PenTool,
  Camera,
  FileImage,
  EyeOff,
  FileText,
  ScanText,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface QuickDockProps {
  currentTool: string;
  onSelectTool: (toolId: string) => void;
}

const SESSION_STORAGE_KEY = 'docucraft_recent_tools_v1';
const MAX_RECENT = 4;

interface ToolMeta {
  labelId: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOL_CATALOG: Record<string, ToolMeta> = {
  scanner: { labelId: 'CamScanner', labelEn: 'CamScanner', icon: Camera },
  organizer: { labelId: 'Atur & Split PDF', labelEn: 'PDF Organizer', icon: Layers },
  merge: { labelId: 'Gabung PDF', labelEn: 'Merge PDF', icon: Layers },
  'compress-pdf': { labelId: 'Kompres PDF', labelEn: 'Compress PDF', icon: Minimize },
  'page-number': { labelId: 'Nomor Halaman', labelEn: 'Page Number', icon: FileText },
  grayscale: { labelId: 'PDF Hitam Putih', labelEn: 'Grayscale PDF', icon: FileText },
  watermark: { labelId: 'Watermark PDF', labelEn: 'Watermark PDF', icon: FileText },
  'pas-foto': { labelId: 'Pas Foto Studio', labelEn: 'Pas Foto Studio', icon: Camera },
  'png-to-jpg': { labelId: 'Konversi Gambar', labelEn: 'Image Converter', icon: FileImage },
  'pdf-to-image': { labelId: 'PDF ke Gambar', labelEn: 'PDF to Image', icon: FileImage },
  'image-to-pdf': { labelId: 'Gambar ke PDF', labelEn: 'Image to PDF', icon: FileImage },
  'compress-image': { labelId: 'Kompres Gambar', labelEn: 'Compress Image', icon: Minimize },
  favicon: { labelId: 'Favicon Pack', labelEn: 'Favicon Pack', icon: Sparkles },
  'qr-code': { labelId: 'QR Code Studio', labelEn: 'QR Code Studio', icon: Sparkles },
  translate: { labelId: 'Terjemahkan Dokumen', labelEn: 'Translate Doc', icon: FileText },
  scribd: { labelId: 'Scribd to PDF', labelEn: 'Scribd to PDF', icon: FileText },
  'pdf-to-word': { labelId: 'PDF ke Word', labelEn: 'PDF to Word', icon: FileText },
  'compress-office': { labelId: 'Kompres Office', labelEn: 'Compress Office', icon: Minimize },
  'pdf-signer': { labelId: 'TTD & E-Materai', labelEn: 'PDF Signer', icon: PenTool },
  'pdf-redact': { labelId: 'Sensor & Redact', labelEn: 'PDF Redact', icon: EyeOff },
  'extract-images': { labelId: 'Ekstrak Gambar', labelEn: 'Extract Images', icon: FileImage },
  'image-to-text': { labelId: 'Gambar ke Teks', labelEn: 'Image to Text', icon: ScanText },
};

const WORKFLOW_SHORTCUTS = [
  {
    id: 'job-apply',
    titleId: 'Berkas Lamaran',
    titleEn: 'Job Application',
    stepsId: 'Pas Foto → Gabung → Kompres',
    stepsEn: 'ID Photo → Merge → Compress',
    targetTool: 'pas-foto',
  },
  {
    id: 'legal-sign',
    titleId: 'Dokumen Legal',
    titleEn: 'Legal Document',
    stepsId: 'Sensor Data → TTD / Materai',
    stepsEn: 'Redact Data → Sign / Stamp',
    targetTool: 'pdf-signer',
  },
  {
    id: 'scan-clean',
    titleId: 'Rapikan Scan',
    titleEn: 'Clean Scans',
    stepsId: 'Gambar ke PDF → Kompres',
    stepsEn: 'Image to PDF → Compress',
    targetTool: 'image-to-pdf',
  },
];

function readRecentFromSession(): string[] {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id in TOOL_CATALOG).slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function writeRecentToSession(ids: string[]) {
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export const QuickDock: React.FC<QuickDockProps> = ({ currentTool, onSelectTool }) => {
  const { lang } = useI18n();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [recentTools, setRecentTools] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readRecentFromSession() : [],
  );

  useEffect(() => {
    if (!currentTool || currentTool === 'overview' || !(currentTool in TOOL_CATALOG)) {
      return;
    }
    setRecentTools((prev) => {
      const next = [currentTool, ...prev.filter((id) => id !== currentTool)].slice(0, MAX_RECENT);
      writeRecentToSession(next);
      return next;
    });
  }, [currentTool]);

  const handleClearRecent = () => {
    setRecentTools([]);
    writeRecentToSession([]);
  };

  if (isCollapsed) {
    return (
      <div className="hidden xl:block fixed left-4 top-1/2 -translate-y-1/2 z-30">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          title={lang === 'en' ? 'Show Quick Dock' : 'Tampilkan Akses Cepat'}
          className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-surface-100/95 hover:bg-surface-50 border border-border-strong text-xs font-medium text-zinc-200 shadow-elevated backdrop-blur-md transition"
        >
          <Clock className="w-3.5 h-3.5 text-emerald-400" />
          <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label={lang === 'en' ? 'Quick Dock' : 'Akses Cepat'}
      className="hidden xl:flex fixed left-4 top-1/2 -translate-y-1/2 z-30 w-[232px] flex-col gap-3 rounded-2xl bg-surface-200/95 backdrop-blur-md border border-border-strong p-3.5 shadow-elevated"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-400" />
          <span className="text-sm font-semibold text-white">
            {lang === 'en' ? 'Quick Dock' : 'Akses Cepat'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsCollapsed(true)}
          aria-label={lang === 'en' ? 'Collapse Quick Dock' : 'Sembunyikan Akses Cepat'}
          className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-surface-50 transition"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Recent Tools (sessionStorage) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            {lang === 'en' ? 'Recent (Tab)' : 'Terakhir Dipakai'}
          </span>
          {recentTools.length > 0 && (
            <button
              type="button"
              onClick={handleClearRecent}
              title={lang === 'en' ? 'Clear recent tools' : 'Hapus riwayat tab'}
              className="p-1 rounded text-zinc-500 hover:text-zinc-200 transition"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>

        {recentTools.length === 0 ? (
          <p className="text-xs text-zinc-500 leading-relaxed py-1">
            {lang === 'en'
              ? 'Tools you open in this tab will appear here.'
              : 'Modul yang kamu buka di tab ini akan muncul di sini.'}
          </p>
        ) : (
          <div className="space-y-1">
            {recentTools.map((toolId) => {
              const meta = TOOL_CATALOG[toolId];
              if (!meta) return null;
              const Icon = meta.icon;
              const active = currentTool === toolId;
              return (
                <button
                  key={toolId}
                  type="button"
                  onClick={() => onSelectTool(toolId)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition text-left ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-zinc-300 hover:text-white hover:bg-surface-100 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{lang === 'en' ? meta.labelEn : meta.labelId}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Workflow Shortcuts */}
      <div className="border-t border-border pt-2.5">
        <span className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2">
          {lang === 'en' ? 'Workflows' : 'Paket Alur Cepat'}
        </span>
        <div className="space-y-1.5">
          {WORKFLOW_SHORTCUTS.map((wf) => (
            <button
              key={wf.id}
              type="button"
              onClick={() => onSelectTool(wf.targetTool)}
              className="group w-full text-left p-2 rounded-xl bg-surface-100/80 hover:bg-surface-50 border border-border hover:border-emerald-500/40 transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-100 group-hover:text-white">
                  {lang === 'en' ? wf.titleEn : wf.titleId}
                </span>
                <ArrowRight className="w-3 h-3 text-zinc-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition" />
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-400 truncate">
                {lang === 'en' ? wf.stepsEn : wf.stepsId}
              </p>
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-zinc-500 border-t border-border/60 pt-2 leading-snug">
        {lang === 'en'
          ? 'Saved in tab session only; cleared when tab closes.'
          : 'Hanya di sesi tab; otomatis hilang saat tab ditutup.'}
      </p>
    </aside>
  );
};
