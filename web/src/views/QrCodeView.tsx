import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { BrowserQRCodeReader } from '@zxing/browser';
import {
  AlertCircle,
  Camera,
  Check,
  Clipboard,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Link as LinkIcon,
  QrCode,
  RefreshCw,
  ScanLine,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { downloadBlob, formatBytes } from '../lib/utils';

type Tab = 'generate' | 'decode';
type ErrorCorrection = 'L' | 'M' | 'Q' | 'H';

interface DecodedImageInfo {
  url: string;
  name: string;
  size: number;
  source: 'upload' | 'clipboard' | 'dragdrop';
}

const DEFAULT_TEXT = 'https://toolsdoc.vercel.app';

export function QrCodeView() {
  const [activeTab, setActiveTab] = useState<Tab>('generate');
  const [text, setText] = useState(DEFAULT_TEXT);
  const [size, setSize] = useState(768);
  const [errorCorrection, setErrorCorrection] = useState<ErrorCorrection>('M');
  const [foreground, setForeground] = useState('#18181b');
  const [background, setBackground] = useState('#ffffff');
  const [pngDataUrl, setPngDataUrl] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const [generationError, setGenerationError] = useState('');

  const [decodeResult, setDecodeResult] = useState('');
  const [decodeError, setDecodeError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [decodedImage, setDecodedImage] = useState<DecodedImageInfo | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const scanControlsRef = useRef<{ stop: () => void } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const decodedImageRef = useRef<DecodedImageInfo | null>(null);

  const isMac =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent || navigator.platform || '');

  useEffect(() => {
    decodedImageRef.current = decodedImage;
  }, [decodedImage]);

  useEffect(() => {
    let isCurrent = true;

    const generate = async () => {
      if (!text.trim()) {
        setPngDataUrl('');
        setSvgMarkup('');
        setGenerationError('Masukkan teks atau URL untuk membuat QR code.');
        return;
      }

      try {
        const options = {
          errorCorrectionLevel: errorCorrection,
          width: size,
          margin: 2,
          color: { dark: foreground, light: background },
        };
        const [dataUrl, svg] = await Promise.all([
          QRCode.toDataURL(text, options),
          QRCode.toString(text, { ...options, type: 'svg' }),
        ]);

        if (isCurrent) {
          setPngDataUrl(dataUrl);
          setSvgMarkup(svg);
          setGenerationError('');
        }
      } catch {
        if (isCurrent) setGenerationError('QR code tidak bisa dibuat dari input ini.');
      }
    };

    void generate();
    return () => {
      isCurrent = false;
    };
  }, [text, size, errorCorrection, foreground, background]);

  useEffect(() => {
    return () => {
      stopScanner();
      if (decodedImageRef.current?.url) {
        URL.revokeObjectURL(decodedImageRef.current.url);
      }
    };
  }, []);

  const stopScanner = () => {
    scanControlsRef.current?.stop();
    scanControlsRef.current = null;
    setIsScanning(false);
  };

  const startScanner = async () => {
    if (!videoRef.current) return;

    setDecodeError('');
    setDecodeResult('');
    stopScanner();

    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } }, audio: false },
        videoRef.current,
        (result) => {
          if (result) {
            setDecodeResult(result.getText());
            setDecodeError('');
            controls.stop();
            scanControlsRef.current = null;
            setIsScanning(false);
          }
        },
      );
      scanControlsRef.current = controls;
      setIsScanning(true);
    } catch {
      setDecodeError('Kamera tidak dapat diakses. Izinkan akses kamera, lalu coba lagi lewat HTTPS atau localhost.');
    }
  };

  const tryInvertedCanvasDecode = async (
    imageUrl: string,
    reader: BrowserQRCodeReader,
  ): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context tidak tersedia'));
            return;
          }
          ctx.drawImage(img, 0, 0);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            d[i] = 255 - d[i];
            d[i + 1] = 255 - d[i + 1];
            d[i + 2] = 255 - d[i + 2];
          }
          ctx.putImageData(imgData, 0, 0);
          const res = reader.decodeFromCanvas(canvas);
          resolve(res.getText());
        } catch (e) {
          reject(e);
        }
      };
      img.onerror = () => reject(new Error('Gagal memuat gambar'));
      img.src = imageUrl;
    });
  };

  const processImageFile = async (
    file: File,
    source: 'upload' | 'clipboard' | 'dragdrop',
  ) => {
    setIsDecoding(true);
    setDecodeError('');
    setDecodeResult('');
    stopScanner();

    const previewUrl = URL.createObjectURL(file);
    setDecodedImage((prev) => {
      if (prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return {
        url: previewUrl,
        name:
          source === 'clipboard'
            ? 'Screenshot / Clipboard'
            : file.name || 'QR Image',
        size: file.size,
        source,
      };
    });

    try {
      const reader = new BrowserQRCodeReader();
      let detectedText = '';

      try {
        const result = await reader.decodeFromImageUrl(previewUrl);
        detectedText = result.getText();
      } catch {
        // Fallback: inverted color decode (cocok untuk screenshot mode gelap)
        detectedText = await tryInvertedCanvasDecode(previewUrl, reader);
      }

      setDecodeResult(detectedText);
      setDecodeError('');
    } catch {
      setDecodeError(
        'QR code tidak dapat ditemukan pada gambar ini. Pastikan gambar memuat QR code yang jelas dan tajam, atau coba scan via kamera.',
      );
    } finally {
      setIsDecoding(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    setDecodeError('');

    if (!navigator.clipboard?.read) {
      setDecodeError(
        `Browser tidak mendukung tombol baca clipboard otomatis. Silakan gunakan shortcut keyboard ${
          isMac ? '⌘V' : 'Ctrl+V'
        } untuk menempel gambar langsung.`,
      );
      return;
    }

    try {
      setIsDecoding(true);
      const items = await navigator.clipboard.read();
      let imageBlob: Blob | null = null;
      let mimeType = 'image/png';

      for (const item of items) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) {
          imageBlob = await item.getType(type);
          mimeType = type;
          break;
        }
      }

      if (!imageBlob) {
        setIsDecoding(false);
        setDecodeError(
          `Tidak ada gambar di clipboard. Silakan salin gambar atau screenshot terlebih dahulu (atau tekan ${
            isMac ? '⌘V' : 'Ctrl+V'
          }).`,
        );
        return;
      }

      const ext = mimeType.split('/')[1] || 'png';
      const file = new File([imageBlob], `clipboard-${Date.now()}.${ext}`, {
        type: mimeType,
      });
      await processImageFile(file, 'clipboard');
    } catch (err: unknown) {
      setIsDecoding(false);
      const isNotAllowed =
        err instanceof Error && err.name === 'NotAllowedError';
      if (isNotAllowed) {
        setDecodeError(
          `Izin akses clipboard ditolak browser. Izinkan akses clipboard atau gunakan shortcut ${
            isMac ? '⌘V' : 'Ctrl+V'
          } untuk menempel gambar.`,
        );
      } else {
        setDecodeError(
          `Gagal membaca clipboard. Silakan gunakan shortcut keyboard ${
            isMac ? '⌘V' : 'Ctrl+V'
          } untuk menempel gambar.`,
        );
      }
    }
  };

  const handleClearImage = () => {
    if (decodedImage?.url) {
      URL.revokeObjectURL(decodedImage.url);
    }
    setDecodedImage(null);
    setDecodeResult('');
    setDecodeError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Keyboard shortcut listener untuk paste gambar secara global saat tab decode aktif
  useEffect(() => {
    if (activeTab !== 'decode') return;

    const handleGlobalPaste = (e: ClipboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable);

      if (isInput) return;

      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          if (file.type.startsWith('image/')) {
            e.preventDefault();
            void processImageFile(file, 'clipboard');
            return;
          }
        }
      }

      const items = e.clipboardData?.items;
      if (items && items.length > 0) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.startsWith('image/')) {
            const blob = item.getAsFile();
            if (blob) {
              e.preventDefault();
              const ext = blob.type.split('/')[1] || 'png';
              const file = new File([blob], `clipboard-${Date.now()}.${ext}`, {
                type: blob.type,
              });
              void processImageFile(file, 'clipboard');
              return;
            }
          }
        }
      }
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => {
      window.removeEventListener('paste', handleGlobalPaste);
    };
  }, [activeTab]);

  const copyResult = async () => {
    if (!decodeResult) return;
    await navigator.clipboard.writeText(decodeResult);
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), 1800);
  };

  const downloadPng = () => {
    if (!pngDataUrl) return;
    const link = document.createElement('a');
    link.href = pngDataUrl;
    link.download = 'docucraft-qr-code.png';
    link.click();
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    downloadBlob(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }), 'docucraft-qr-code.svg');
  };

  const isUrl = /^https?:\/\//i.test(decodeResult);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-zinc-400 text-xs font-mono">
          <span>WEB ASSETS</span><span>/</span><span>QR STUDIO</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-amber-400">QR Code Studio</h1>
        <p className="max-w-2xl text-sm sm:text-base text-zinc-400 leading-relaxed">
          Generate QR code, decode gambar, scan via kamera, atau paste screenshot langsung dari clipboard. Semua diproses lokal di browser.
        </p>
      </section>

      <div className="inline-flex rounded-lg border border-border bg-surface-100 p-1">
        {[
          { id: 'generate' as const, label: 'Generate', icon: QrCode },
          { id: 'decode' as const, label: 'Decode & Scan', icon: ScanLine },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id !== 'decode') stopScanner();
              }}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                activeTab === tab.id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />{tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'generate' ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <section className="studio-card p-5 sm:p-6 space-y-5">
            <div>
              <label htmlFor="qr-content" className="block text-sm font-medium text-white mb-2">Content</label>
              <textarea
                id="qr-content"
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={6}
                placeholder="URL, teks, WiFi config, atau data lainnya..."
                className="w-full resize-y rounded-lg border border-border bg-surface-100 px-3 py-2.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-zinc-500"
              />
              <p className="mt-2 text-[11px] text-zinc-500">QR statis — data tidak disimpan atau dikirim ke server.</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2 text-xs text-zinc-300">
                <span>Ukuran output: {size}px</span>
                <input type="range" min="256" max="2048" step="64" value={size} onChange={(event) => setSize(Number(event.target.value))} className="w-full accent-zinc-100" />
              </label>
              <label className="space-y-2 text-xs text-zinc-300">
                <span>Error correction</span>
                <select value={errorCorrection} onChange={(event) => setErrorCorrection(event.target.value as ErrorCorrection)} className="w-full rounded-md border border-border bg-surface-100 px-3 py-2 text-sm text-zinc-100 outline-none">
                  <option value="L">Low (7%)</option><option value="M">Medium (15%)</option><option value="Q">Quartile (25%)</option><option value="H">High (30%)</option>
                </select>
              </label>
              <label className="flex items-center justify-between rounded-lg border border-border bg-surface-100 px-3 py-2 text-xs text-zinc-300">
                Foreground <input type="color" value={foreground} onChange={(event) => setForeground(event.target.value)} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent" />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-border bg-surface-100 px-3 py-2 text-xs text-zinc-300">
                Background <input type="color" value={background} onChange={(event) => setBackground(event.target.value)} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent" />
              </label>
            </div>
          </section>

          <aside className="studio-card p-5 sm:p-6 flex flex-col items-center justify-center gap-4">
            {pngDataUrl ? <img src={pngDataUrl} alt="Generated QR code" className="w-full max-w-[280px] rounded-lg bg-white p-3 image-rendering-pixelated" /> : <div className="aspect-square w-full max-w-[280px] rounded-lg border border-dashed border-border flex items-center justify-center text-xs text-zinc-500">Preview unavailable</div>}
            {generationError && <p className="text-center text-xs text-red-400">{generationError}</p>}
            <div className="grid w-full grid-cols-2 gap-2">
              <button onClick={downloadPng} disabled={!pngDataUrl} className="btn-primary flex items-center justify-center gap-2 py-2 text-xs disabled:opacity-50"><Download className="w-3.5 h-3.5" />PNG</button>
              <button onClick={downloadSvg} disabled={!svgMarkup} className="btn-secondary flex items-center justify-center gap-2 py-2 text-xs disabled:opacity-50"><Download className="w-3.5 h-3.5" />SVG</button>
            </div>
          </aside>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Kamera Section */}
          <section className="studio-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Scan dari kamera</h2>
                <p className="mt-1 text-xs text-zinc-500">Arahkan kamera ke QR code secara langsung.</p>
              </div>
              <Camera className="w-5 h-5 text-zinc-400" />
            </div>
            <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-black">
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
              <div className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-white/75 shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" />
            </div>
            <button
              onClick={isScanning ? stopScanner : startScanner}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 text-xs"
            >
              {isScanning ? (
                <>
                  <Square className="w-3.5 h-3.5" />Stop camera
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />Start camera
                </>
              )}
            </button>
          </section>

          {/* Decode Gambar & Clipboard Section */}
          <section className="studio-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Decode dari gambar & clipboard</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Upload gambar, drag & drop, atau paste dari clipboard.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handlePasteFromClipboard()}
                  disabled={isDecoding}
                  title={`Paste dari clipboard (${isMac ? '⌘V' : 'Ctrl+V'})`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition disabled:opacity-50"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Paste</span>
                  <kbd className="hidden sm:inline-block ml-0.5 px-1 py-0.2 text-[10px] bg-emerald-950/60 text-emerald-300/80 rounded border border-emerald-500/30 font-mono">
                    {isMac ? '⌘V' : 'Ctrl+V'}
                  </kbd>
                </button>
                <ImageIcon className="w-5 h-5 text-zinc-400 hidden sm:block" />
              </div>
            </div>

            {/* Dropzone atau Preview Card */}
            {!decodedImage ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    void processImageFile(file, 'dragdrop');
                  } else if (file) {
                    setDecodeError('File harus berupa format gambar (PNG, JPG, atau WebP).');
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`relative flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3.5 rounded-xl border-2 border-dashed p-6 text-center transition ${
                  isDragOver
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-border bg-surface-100/70 hover:border-zinc-500 hover:bg-surface-100'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                  className="sr-only"
                  disabled={isDecoding}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void processImageFile(file, 'upload');
                    event.target.value = '';
                  }}
                />

                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-800/80 border border-zinc-700/60 text-zinc-300 shadow-sm">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 shadow-sm">
                    <ClipboardPaste className="w-5 h-5" />
                  </div>
                </div>

                <div className="space-y-1.5 max-w-sm">
                  <p className="text-xs sm:text-sm font-medium text-zinc-200">
                    {isDecoding ? (
                      <span className="inline-flex items-center gap-2 text-zinc-200">
                        <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                        Membaca QR code...
                      </span>
                    ) : (
                      <span>Pilih gambar atau seret file ke sini</span>
                    )}
                  </p>
                  <p className="text-xs text-zinc-400">
                    Atau tekan{' '}
                    <kbd className="px-1.5 py-0.5 text-[11px] bg-zinc-800 text-zinc-300 rounded border border-zinc-700 font-mono shadow-sm">
                      {isMac ? '⌘V' : 'Ctrl+V'}
                    </kbd>{' '}
                    untuk paste screenshot langsung
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    disabled={isDecoding}
                    className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Pilih Gambar</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handlePasteFromClipboard();
                    }}
                    disabled={isDecoding}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-3 py-1.5 text-xs font-medium text-emerald-300 transition"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste dari Clipboard</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-surface-100 p-4 space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                  className="sr-only"
                  disabled={isDecoding}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void processImageFile(file, 'upload');
                    event.target.value = '';
                  }}
                />
                <div className="flex items-center gap-3.5">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-black/60 flex items-center justify-center">
                    <img
                      src={decodedImage.url}
                      alt="QR Source Preview"
                      className="max-h-full max-w-full object-contain p-1"
                    />
                    {isDecoding && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-[1px]">
                        <RefreshCw className="w-5 h-5 animate-spin text-emerald-400" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold text-zinc-200">
                        {decodedImage.name}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-mono border ${
                          decodedImage.source === 'clipboard'
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            : decodedImage.source === 'dragdrop'
                            ? 'border-sky-500/30 bg-sky-500/15 text-sky-300'
                            : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {decodedImage.source === 'clipboard'
                          ? 'Clipboard'
                          : decodedImage.source === 'dragdrop'
                          ? 'Drag & Drop'
                          : 'Upload'}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 font-mono">
                      {formatBytes(decodedImage.size)}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-0.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isDecoding}
                        className="text-xs text-zinc-300 hover:text-white underline underline-offset-2 transition inline-flex items-center gap-1"
                      >
                        <Upload className="w-3 h-3 text-zinc-400" />
                        Ganti file
                      </button>
                      <span className="text-zinc-600">•</span>
                      <button
                        type="button"
                        onClick={() => void handlePasteFromClipboard()}
                        disabled={isDecoding}
                        className="text-xs text-emerald-400 hover:text-emerald-300 underline underline-offset-2 transition inline-flex items-center gap-1"
                      >
                        <ClipboardPaste className="w-3 h-3" />
                        Paste baru ({isMac ? '⌘V' : 'Ctrl+V'})
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClearImage}
                    disabled={isDecoding}
                    title="Hapus gambar"
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-surface-50 hover:text-white transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Error Message */}
            {decodeError && (
              <div className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium text-red-200">Gagal Membaca QR Code</p>
                  <p className="text-[11px] text-red-300/90 leading-relaxed">{decodeError}</p>
                </div>
              </div>
            )}

            {/* Result Box */}
            {decodeResult && (
              <div className="space-y-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
                    <Check className="w-3.5 h-3.5" />
                    <span>QR Code Berhasil Ditemukan</span>
                  </div>
                  {isUrl && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300 border border-emerald-500/30">
                      URL Link
                    </span>
                  )}
                </div>

                <div className="relative group">
                  <p className="break-words rounded-md bg-black/40 border border-emerald-500/20 p-2.5 font-mono text-xs text-zinc-100 select-all">
                    {decodeResult}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => void copyResult()}
                    className="btn-secondary flex flex-1 items-center justify-center gap-2 py-2 text-xs"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Teks</span>
                      </>
                    )}
                  </button>
                  {isUrl && (
                    <a
                      href={decodeResult}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary flex flex-1 items-center justify-center gap-2 py-2 text-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka URL</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
