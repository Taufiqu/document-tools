import React, { useState, useEffect, useCallback } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { extractTextFromImage, OcrProgress } from '@/lib/ocr-engine';
import { formatBytes } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import {
  ScanText,
  Copy,
  Check,
  Loader2,
  RotateCcw,
  RefreshCw,
  ClipboardPaste,
} from 'lucide-react';

function getFriendlyStatus(status: string, t: (id: string, en: string) => string): string {
  const normalized = status.toLowerCase();
  if (normalized.includes('loading tesseract') || normalized.includes('initializing')) {
    return t('Menyiapkan mesin OCR...', 'Preparing OCR engine...');
  }
  if (normalized.includes('loading language')) {
    return t('Memuat model teks (ind+eng)...', 'Loading text model (ind+eng)...');
  }
  if (normalized.includes('recognizing')) {
    return t('Membaca teks dari gambar...', 'Reading text from image...');
  }
  return t('Memproses gambar...', 'Processing image...');
}

export function ImageToTextView() {
  const { t } = useI18n();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<OcrProgress>({ status: '', progress: 0 });
  const [extractedText, setExtractedText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const runOcr = useCallback(async (file: File) => {
    setIsProcessing(true);
    setError(null);
    setExtractedText('');
    setConfidence(null);
    setCopied(false);
    setProgress({ status: 'initializing', progress: 0 });

    try {
      const result = await extractTextFromImage(file, (info) => {
        setProgress(info);
      });
      setExtractedText(result.text);
      setConfidence(result.confidence);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Gagal mengekstrak teks dari gambar.', 'Failed to extract text from image.'),
      );
    } finally {
      setIsProcessing(false);
    }
  }, [t]);

  const handleImageSelected = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    setSelectedFile(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    void runOcr(file);
  }, [runOcr]);

  const handleFilesSelected = useCallback((files: File[]) => {
    if (files.length === 0) return;
    handleImageSelected(files[0]);
  }, [handleImageSelected]);

  // Support Ctrl+V / Cmd+V clipboard image paste anywhere in this view
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            const ext = blob.type.split('/')[1] || 'png';
            const pastedFile = new File([blob], `clipboard-image.${ext}`, { type: blob.type });
            handleImageSelected(pastedFile);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleImageSelected]);

  const handleCopy = async () => {
    if (!extractedText) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = extractedText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setExtractedText('');
    setConfidence(null);
    setError(null);
    setCopied(false);
    setIsProcessing(false);
  };

  const wordCount = extractedText.trim() ? extractedText.trim().split(/\s+/).length : 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-zinc-400 text-xs font-mono mb-1">
            <ScanText className="w-3.5 h-3.5" />
            <span>MODULE / IMAGE TO TEXT</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-violet-400">
            {t('Gambar ke Teks (OCR)', 'Image to Text (OCR)')}
          </h1>
          <p className="text-sm sm:text-base text-zinc-400">
            {t(
              'Ekstrak teks dari gambar atau screenshot secara lokal di browser, langsung siap copy.',
              'Extract text from images or screenshots locally in your browser, ready to copy.',
            )}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-200 border border-border text-[11px] font-mono text-zinc-400 self-start sm:self-auto">
          <ClipboardPaste className="w-3.5 h-3.5 text-zinc-300" />
          <span>{t('Tip: Tekan Ctrl+V untuk paste gambar', 'Tip: Press Ctrl+V to paste image')}</span>
        </div>
      </div>

      {!selectedFile ? (
        <Dropzone
          onFilesSelected={handleFilesSelected}
          multiple={false}
          accept="image/*"
          enableFolderUpload={false}
          enableGoogleDrive={false}
          icon={ScanText}
          title={t('Pilih, lepas, atau paste (Ctrl+V) gambar', 'Select, drop, or paste (Ctrl+V) an image')}
          subtitle={t(
            'Mendukung PNG, JPG, WebP — diproses 100% di browser tanpa upload server',
            'Supports PNG, JPG, WebP — processed 100% locally in browser memory',
          )}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Left: Image Preview */}
          <div className="rounded-xl bg-surface-200 border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{selectedFile.name}</p>
                <p className="text-[11px] font-mono text-zinc-500">{formatBytes(selectedFile.size)}</p>
              </div>
              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-100 hover:bg-zinc-800 border border-border text-xs text-zinc-300 transition cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('Ganti Gambar', 'Change Image')}</span>
              </button>
            </div>

            <div className="p-4 bg-zinc-950/60 flex items-center justify-center min-h-[280px] max-h-[480px]">
              <img
                src={previewUrl}
                alt={selectedFile.name}
                className="max-w-full max-h-[440px] object-contain rounded-lg border border-zinc-800/80"
              />
            </div>
          </div>

          {/* Right: Extracted Text Output */}
          <div className="rounded-xl bg-surface-200 border border-border flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-white">
                  {t('Hasil Teks', 'Extracted Text')}
                </span>
                {!isProcessing && confidence !== null && extractedText && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-100 border border-border text-zinc-400">
                    {wordCount} {t('kata', 'words')} • {confidence}%
                  </span>
                )}
              </div>

              <button
                onClick={handleCopy}
                disabled={isProcessing || !extractedText}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  copied
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-zinc-100 hover:bg-white text-zinc-950'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t('Tersalin!', 'Copied!') : t('Copy Teks', 'Copy Text')}</span>
              </button>
            </div>

            {isProcessing ? (
              <div className="p-8 min-h-[320px] flex flex-col items-center justify-center gap-4 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-zinc-300" />
                <div className="w-full max-w-xs space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                    <span>{getFriendlyStatus(progress.status, t)}</span>
                    <span>{progress.progress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-zinc-100 transition-all duration-200"
                      style={{ width: `${Math.max(4, progress.progress)}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : error ? (
              <div className="p-8 min-h-[320px] flex flex-col items-center justify-center gap-3 text-center">
                <p className="text-xs text-red-400 max-w-sm">{error}</p>
                <button
                  onClick={() => selectedFile && runOcr(selectedFile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-100 hover:bg-zinc-800 border border-border text-xs text-zinc-200 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('Coba Lagi', 'Retry')}</span>
                </button>
              </div>
            ) : (
              <div className="p-3">
                <textarea
                  value={extractedText}
                  onChange={(e) => setExtractedText(e.target.value)}
                  placeholder={t(
                    'Tidak ada teks yang terdeteksi pada gambar ini.',
                    'No text detected in this image.',
                  )}
                  spellCheck={false}
                  className="w-full min-h-[320px] max-h-[440px] p-3 rounded-lg bg-zinc-950/70 border border-border text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500 resize-y font-sans leading-relaxed"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
