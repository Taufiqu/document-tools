import React, { useState, useEffect } from 'react';
import {
  FileText,
  Layers,
  Grid,
  Shield,
  Image as ImageIcon,
  Sparkles,
  Download,
  Minimize2,
  Minimize,
  X,
  Laptop,
  Check,
  Hash,
  Printer,
  Camera,
  ChevronDown,
  QrCode,
  Languages,
  BookOpen,
  FileEdit,
  FileArchive,
  PenTool,
  EyeOff,
  FileImage,
  Globe,
  ScanText,
  Star,
} from 'lucide-react';
import { PrivacyBadge } from './PrivacyBadge';
import { useI18n } from '@/lib/i18n';

interface NavbarProps {
  currentTool: string;
  onSelectTool: (toolId: string) => void;
}

export function Navbar({ currentTool, onSelectTool }: NavbarProps) {
  const { lang, dict, t, setLanguageMode } = useI18n();
  const [showDesktopModal, setShowDesktopModal] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallPWA = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult?.outcome === 'accepted') {
        setIsInstallable(false);
      }
      setDeferredPrompt(null);
      setShowDesktopModal(false);
    }
  };

  const toolGroups = [
    {
      id: 'pdf',
      label: dict.nav.groups.pdf,
      icon: FileText,
      items: [
        { id: 'organizer', label: dict.nav.tools.organizer, icon: FileText },
        { id: 'pdf-signer', label: dict.nav.tools.pdfSigner, icon: PenTool },
        { id: 'pdf-redact', label: dict.nav.tools.pdfRedact, icon: EyeOff },
        { id: 'merge', label: dict.nav.tools.merge, icon: Layers },
        { id: 'compress-pdf', label: dict.nav.tools.compressPdf, icon: Minimize },
        { id: 'page-number', label: dict.nav.tools.pageNumber, icon: Hash },
        { id: 'grayscale', label: dict.nav.tools.grayscale, icon: Printer },
        { id: 'watermark', label: dict.nav.tools.watermark, icon: Shield },
      ],
    },
    {
      id: 'image',
      label: dict.nav.groups.image,
      icon: ImageIcon,
      items: [
        { id: 'scanner', label: dict.nav.tools.scanner, icon: Camera },
        { id: 'image-to-text', label: dict.nav.tools.imageToText, icon: ScanText },
        { id: 'pas-foto', label: dict.nav.tools.pasFoto, icon: Camera },
        { id: 'png-to-jpg', label: dict.nav.tools.pngToJpg, icon: ImageIcon },
        { id: 'compress-image', label: dict.nav.tools.compressImage, icon: Minimize2 },
      ],
    },
    {
      id: 'convert',
      label: dict.nav.groups.convert,
      icon: Download,
      items: [
        { id: 'extract-images', label: dict.nav.tools.extractImages, icon: FileImage },
        { id: 'compress-office', label: dict.nav.tools.compressOffice, icon: FileArchive },
        { id: 'pdf-to-word', label: dict.nav.tools.pdfToWord, icon: FileEdit },
        { id: 'pdf-to-image', label: dict.nav.tools.pdfToImage, icon: ImageIcon },
        { id: 'image-to-pdf', label: dict.nav.tools.imageToPdf, icon: Download },
        { id: 'translate', label: dict.nav.tools.translate, icon: Languages },
        { id: 'scribd', label: dict.nav.tools.scribd, icon: BookOpen },
      ],
    },
    {
      id: 'web',
      label: dict.nav.groups.web,
      icon: Sparkles,
      items: [
        { id: 'favicon', label: dict.nav.tools.favicon, icon: Sparkles },
        { id: 'qr-code', label: dict.nav.tools.qrCode, icon: QrCode },
      ],
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Logo */}
          <button
            onClick={() => onSelectTool('overview')}
            className="flex items-center gap-2.5 group text-left cursor-pointer"
          >
            <div className="w-7 h-7 rounded-md bg-zinc-100 text-zinc-950 flex items-center justify-center font-bold text-xs">
              D
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm tracking-tight text-white">
                  DocuCraft
                </span>
                <span className="text-[10px] text-zinc-500 font-mono">
                  v1.2
                </span>
              </div>
            </div>
          </button>

          {/* Privacy, Creator & Desktop Buttons */}
          <div className="flex items-center gap-2">
            <a
              href="https://taufiqu.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-100 border border-border hover:border-border-strong text-zinc-300 hover:text-white transition text-xs font-medium"
              title={dict.nav.visitPortfolio}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>{dict.common.byCreator}</span>
            </a>

            <a
              href="https://github.com/Taufiqu/document-tools"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-100 border border-border hover:border-amber-500/40 text-zinc-300 hover:text-white transition text-xs font-medium group"
              title={dict.nav.starOnGithub}
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20 group-hover:fill-amber-400 transition" />
              <span className="hidden sm:inline text-[11px]">{dict.nav.starOnGithub}</span>
            </a>

            <PrivacyBadge />

            {/* Language Switcher (EN | ID) */}
            <div
              className="flex items-center rounded-md bg-surface-100 border border-border p-0.5 text-[11px] font-mono"
              role="group"
              aria-label={dict.nav.languageLabel}
            >
              <Globe className="w-3 h-3 text-zinc-400 mx-1.5 hidden sm:inline" />
              <button
                onClick={() => setLanguageMode('en')}
                className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                  lang === 'en' ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                }`}
                title={dict.nav.english}
              >
                EN
              </button>
              <button
                onClick={() => setLanguageMode('id')}
                className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                  lang === 'id' ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                }`}
                title={dict.nav.indonesian}
              >
                ID
              </button>
            </div>

            <button
              onClick={() => setShowDesktopModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-100 border border-border hover:border-border-strong text-zinc-400 hover:text-zinc-200 transition text-xs cursor-pointer relative"
              title={dict.nav.desktopModalTitle}
            >
              <Laptop className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden sm:inline text-[11px]">
                {isInstallable ? dict.nav.installNow : dict.nav.desktopApp}
              </span>
              {isInstallable && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>
          </div>
        </div>

        {/* Tool navigation grouped by document type */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center gap-1 py-1.5 border-t border-border/50 text-xs">
          <button
            onClick={() => {
              setOpenGroup(null);
              onSelectTool('overview');
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md whitespace-nowrap transition text-xs font-medium cursor-pointer ${
              currentTool === 'overview'
                ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-subtle'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-surface-100'
            }`}
          >
            <Grid className={`w-3.5 h-3.5 ${currentTool === 'overview' ? 'text-zinc-950' : 'text-zinc-500'}`} />
            <span>{dict.nav.overview}</span>
          </button>

          {toolGroups.map((group) => {
            const Icon = group.icon;
            const isActive = group.items.some((item) => item.id === currentTool);
            const isOpen = openGroup === group.id;

            return (
              <div key={group.id} className="relative">
                <button
                  onClick={() => setOpenGroup(isOpen ? null : group.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md whitespace-nowrap transition text-xs font-medium cursor-pointer ${
                    isActive
                      ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-subtle'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-surface-100'
                  }`}
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-zinc-950' : 'text-zinc-500'}`} />
                  <span>{group.label}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-2 z-50 min-w-48 rounded-lg border border-border bg-surface-200 p-1.5 shadow-elevated"
                  >
                    {group.items.map((item) => {
                      const ItemIcon = item.icon;
                      const itemIsActive = currentTool === item.id;
                      return (
                        <button
                          key={item.id}
                          role="menuitem"
                          onClick={() => {
                            setOpenGroup(null);
                            onSelectTool(item.id);
                          }}
                          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs transition ${
                            itemIsActive
                              ? 'bg-zinc-100 font-semibold text-zinc-950'
                              : 'text-zinc-300 hover:bg-surface-100 hover:text-white'
                          }`}
                        >
                          <ItemIcon className="w-3.5 h-3.5" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </header>

      {/* Desktop App Information Modal */}
      {showDesktopModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg bg-surface-200 border border-border rounded-xl p-6 shadow-elevated text-zinc-200">
            <button
              onClick={() => setShowDesktopModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-surface-100 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-4">
              <div className="p-2 rounded-lg bg-surface-100 border border-border text-zinc-100">
                <Laptop className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">{t('Aplikasi Desktop DocuCraft', 'DocuCraft Desktop App')}</h3>
                <p className="text-xs text-zinc-400">{t('Pengalaman offline mandiri tanpa install berat', 'Zero-install standalone offline experience')}</p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-zinc-300 mb-5">
              <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                <div className="flex items-center justify-between gap-2 font-medium text-emerald-400 mb-1.5">
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="font-semibold">{t('Aplikasi Mandiri PWA', 'PWA Standalone App')}</span>
                  </div>
                  {isInstallable && (
                    <button
                      onClick={handleInstallPWA}
                      className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs transition cursor-pointer shadow-sm"
                    >
                      {t('Install Sekarang', 'Install Now')}
                    </button>
                  )}
                </div>
                <p className="text-zinc-300 text-[11px] leading-relaxed">
                  {t(
                    <>Pasang DocuCraft langsung ke Windows Taskbar &amp; Start Menu sebagai aplikasi desktop mandiri. Berjalan 100% offline, tanpa URL bar, dan <strong>bebas popup Windows SmartScreen</strong>.</>,
                    <>Install DocuCraft directly to your Taskbar &amp; Start Menu as a standalone desktop app. Runs 100% offline, without a URL bar, and <strong>free of SmartScreen warnings</strong>.</>
                  )}
                </p>
                {!isInstallable && (
                  <p className="text-zinc-400 text-[10px] mt-2 border-t border-emerald-500/20 pt-1.5">
                    {t(
                      <>💡 Cara install manual: Di Google Chrome atau Microsoft Edge, klik ikon <strong>Install</strong> / <strong>App available</strong> di pojok kanan address bar browser.</>,
                      <>💡 Manual install: In Google Chrome or Microsoft Edge, click the <strong>Install</strong> / <strong>App available</strong> icon on the right side of the address bar.</>
                    )}
                  </p>
                )}
              </div>

              <div className="p-3 rounded-lg bg-surface-100 border border-border">
                <div className="flex items-center gap-2 font-medium text-white mb-1">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t('100% Sisi Klien & Memori RAM Lokal', '100% Client-Side & In-Memory RAM')}</span>
                </div>
                <p className="text-zinc-400 text-[11px] leading-relaxed">
                  {t(
                    'Semua file diproses di RAM lokal komputer Anda via WebAssembly & HTML5 Canvas. Tidak ada file yang dikirim atau disimpan di server mana pun.',
                    'All files are processed in your computer’s local RAM via WebAssembly & HTML5 Canvas. No files are ever sent to or stored on any server.'
                  )}
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowDesktopModal(false)}
              className="w-full py-2 rounded-lg btn-secondary text-xs cursor-pointer"
            >
              {t('Tutup', 'Close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
