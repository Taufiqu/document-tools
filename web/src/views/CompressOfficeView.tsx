import React, { useState } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { ResultModal } from '@/components/ResultModal';
import { formatBytes, downloadBlob, stripExtension } from '@/lib/utils';
import {
  compressOfficeDocument,
  inspectOfficeDocument,
  OfficeCompressionLevel,
  OfficeCompressProgress,
  OfficeCompressResult,
  OfficeInspection,
} from '@/lib/office-compressor';
import {
  FileText,
  FileSpreadsheet,
  Presentation,
  Sliders,
  Loader2,
  FileArchive,
  Image as ImageIcon,
  AlertTriangle,
  Info,
  Type,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function CompressOfficeView() {
  const { t } = useI18n();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<OfficeInspection | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [level, setLevel] = useState<OfficeCompressionLevel>('recommended');
  const [stripFonts, setStripFonts] = useState<boolean>(true);
  const [isCompressing, setIsCompressing] = useState(false);
  const [progress, setProgress] = useState<OfficeCompressProgress | null>(null);

  const [result, setResult] = useState<OfficeCompressResult | null>(null);
  const [resultFilename, setResultFilename] = useState('');
  const [showResultModal, setShowResultModal] = useState(false);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    setErrorMsg(null);
    setSelectedFile(file);

    try {
      const insp = await inspectOfficeDocument(file);
      setInspection(insp);

      if (insp.isLegacy) {
        setErrorMsg(
          t(
            'Format berkas .doc / .ppt / .xls (format lawas biner) belum mendukung kompresi OpenXML. Harap simpan ulang berkas ke format modern (.docx / .pptx / .xlsx) di Microsoft Office atau LibreOffice terlebih dahulu.',
            'Legacy binary .doc / .ppt / .xls files do not support OpenXML compression. Please re-save the file as .docx / .pptx / .xlsx in Microsoft Office or LibreOffice first.'
          )
        );
      }
    } catch {
      setErrorMsg(
        t(
          'Gagal menganalisis struktur dokumen. Berkas mungkin rusak atau terproteksi kata sandi.',
          'Failed to analyze document structure. The file may be corrupted or password-protected.'
        )
      );
    }
  };

  const handleCompress = async () => {
    if (!selectedFile) return;
    setIsCompressing(true);
    setProgress({
      message: t('Mempersiapkan dokumen...', 'Preparing document...'),
      current: 0,
      total: 100,
      percentage: 5,
    });

    try {
      const res = await compressOfficeDocument(selectedFile, {
        level,
        stripEmbeddedFonts: stripFonts,
        onProgress: (p) => setProgress(p),
      });

      const ext = selectedFile.name.split('.').pop() || '';
      const base = stripExtension(selectedFile.name);
      const filename = `${base}_compressed.${ext}`;

      setResult(res);
      setResultFilename(filename);
      setShowResultModal(true);
    } catch (err: any) {
      alert(`${t('Gagal mengompresi dokumen', 'Failed to compress document')}: ${err?.message || err}`);
    } finally {
      setIsCompressing(false);
      setProgress(null);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setInspection(null);
    setErrorMsg(null);
    setResult(null);
  };

  const renderDocIcon = () => {
    if (inspection?.docType === 'word') {
      return <FileText className="w-5 h-5 text-blue-400" />;
    }
    if (inspection?.docType === 'powerpoint') {
      return <Presentation className="w-5 h-5 text-amber-400" />;
    }
    if (inspection?.docType === 'excel') {
      return <FileSpreadsheet className="w-5 h-5 text-emerald-400" />;
    }
    return <FileArchive className="w-5 h-5 text-zinc-400" />;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-zinc-400 text-xs font-mono mb-1">
          <FileArchive className="w-3.5 h-3.5" />
          <span>{t('MODUL / KOMPRESOR OFFICE', 'MODULE / OFFICE COMPRESSOR')}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-emerald-400">
          {t('Kompres Word, PowerPoint & Excel', 'Compress Word, PowerPoint & Excel')}
        </h1>
        <p className="text-sm sm:text-base text-zinc-400">
          {t(
            'Kecilkan ukuran dokumen Word (.docx), presentasi PowerPoint (.pptx), dan spreadsheet Excel (.xlsx) langsung di browser RAM tanpa kirim berkas ke server.',
            'Shrink Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) files directly in browser RAM without uploading files to any server.'
          )}
        </p>
      </div>

      {!selectedFile ? (
        <Dropzone
          onFilesSelected={handleFilesSelected}
          multiple={false}
          accept=".docx,.pptx,.xlsx,.docm,.pptm,.xlsm,.dotx,.potx,.xltx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          title={t(
            'Pilih atau seret file Word (.docx), PowerPoint (.pptx), atau Excel (.xlsx)',
            'Select or drop Word (.docx), PowerPoint (.pptx), or Excel (.xlsx) files'
          )}
          subtitle={t(
            'Proses kompresi gambar, font, & arsip DEFLATE berjalan 100% lokal di browser Anda',
            'Image compression, font cleanup, and DEFLATE archiving run 100% locally in your browser'
          )}
        />
      ) : (
        <div className="space-y-4">
          {/* File summary card */}
          <div className="p-4 rounded-xl bg-surface-200 border border-border flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-lg bg-surface-100 border border-border/80 shrink-0">
                {renderDocIcon()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate max-w-sm sm:max-w-md">
                  {selectedFile.name}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-400 mt-0.5">
                  <span className="text-zinc-200">{inspection?.docLabel}</span>
                  <span>•</span>
                  <span>{t('Ukuran:', 'Size:')} <strong className="text-zinc-200">{formatBytes(selectedFile.size)}</strong></span>
                  {inspection && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        <ImageIcon className="w-3 h-3 text-zinc-400" />
                        {inspection.imageCount} {t('gambar', 'images')}
                      </span>
                      {inspection.fontCount > 0 && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                            <Type className="w-3 h-3 text-amber-400" />
                            {inspection.fontCount} {t('font tersemat', 'embedded fonts')} ({formatBytes(inspection.fontTotalBytes)})
                          </span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={handleReset}
              className="text-xs text-zinc-400 hover:text-white px-2.5 py-1 rounded-md btn-secondary cursor-pointer shrink-0"
            >
              {t('Ganti File', 'Change File')}
            </button>
          </div>

          {/* Embedded Fonts Alert & Toggle */}
          {inspection && inspection.fontCount > 0 && !errorMsg && (
            <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Type className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-200">
                    {t(
                      `Ditemukan ${inspection.fontCount} font tersemat (~${formatBytes(inspection.fontTotalBytes)})`,
                      `Found ${inspection.fontCount} embedded fonts (~${formatBytes(inspection.fontTotalBytes)})`
                    )}
                  </p>
                  <p className="text-amber-200/80 leading-relaxed text-[11px]">
                    {t(
                      'Sebagian besar ukuran dokumen ini disebabkan oleh font duplikat (.odttf). Menghapus font tersemat akan menghemat ukuran hingga 90%+ dan dokumen akan otomatis menggunakan font sistem standar (seperti Times New Roman / Arial) tanpa merusak tampilan.',
                      'Most of this file size comes from duplicated embedded fonts (.odttf). Removing them can save up to 90%+ space while falling back cleanly to standard system fonts (Times New Roman / Arial).'
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStripFonts(!stripFonts)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-700/60 bg-amber-900/40 text-amber-200 hover:bg-amber-900/60 transition cursor-pointer shrink-0 text-xs font-medium"
              >
                {stripFonts ? (
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Square className="w-4 h-4 text-zinc-400" />
                )}
                <span>{t('Hapus Font Duplikat', 'Remove Embedded Fonts')}</span>
              </button>
            </div>
          )}

          {/* Info Notice when 0 images & 0 fonts detected */}
          {inspection && inspection.imageCount === 0 && inspection.fontCount === 0 && !errorMsg && (
            <div className="p-3.5 rounded-xl bg-surface-200 border border-border/80 flex items-start gap-2.5 text-zinc-300 text-xs">
              <Info className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-zinc-200 mb-0.5">{t('Dokumen Berbasis Teks/Data', 'Text/Data-Based Document')}</p>
                <p className="text-zinc-400 leading-relaxed">
                  {t(
                    'Tidak ditemukan gambar raster atau font tersemat dalam berkas ini. Format OpenXML (.docx/.xlsx/.pptx) sudah otomatis memadatkan teks dan tabel menggunakan kompresi DEFLATE. Optimasi struktur arsip tetap akan dijalankan.',
                    'No raster images or embedded fonts were found in this file. OpenXML formats (.docx/.xlsx/.pptx) already compress text and tables using DEFLATE. Archive structure optimization will still run.'
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Error / Warning Notice for legacy format */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-800/60 flex items-start gap-2.5 text-amber-200 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-300 mb-0.5">{t('Format Dokumen Lama Terdeteksi', 'Legacy Document Format Detected')}</p>
                <p className="text-amber-200/90 leading-relaxed">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* Preset options */}
          {!errorMsg && (
            <div className="p-4 rounded-xl bg-surface-200 border border-border space-y-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                <h3 className="text-xs font-semibold text-white">{t('Level Kompresi', 'Compression Level')}</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'extreme',
                    title: t('Kompresi Ekstrem', 'Extreme Compression'),
                    desc: t(
                      'Resolusi gambar maks 1024px & kualitas 60%. Penghematan terbesar (~50–80%), cocok untuk batas email & portal.',
                      'Max 1024px image resolution & 60% quality. Biggest savings (~50–80%), ideal for strict upload limits.'
                    ),
                    tag: t('Maksimum', 'Maximum'),
                  },
                  {
                    id: 'recommended',
                    title: t('Rekomendasi', 'Recommended'),
                    desc: t(
                      'Resolusi gambar maks 1280px HD & kualitas 72%. Keseimbangan tajam dan hemat (~35–65%).',
                      'Max 1280px HD resolution & 72% quality. Balanced sharpness and savings (~35–65%).'
                    ),
                    tag: 'Optimal',
                  },
                  {
                    id: 'mild',
                    title: t('Kompresi Ringan', 'Mild Compression'),
                    desc: t(
                      'Resolusi gambar maks 1600px & kualitas 82%. Kualitas visual prima (~15–35%).',
                      'Max 1600px resolution & 82% quality. High visual fidelity (~15–35% reduction).'
                    ),
                    tag: t('Kualitas Tinggi', 'High Quality'),
                  },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLevel(p.id as OfficeCompressionLevel)}
                    className={`p-3 rounded-lg border text-left transition cursor-pointer flex flex-col justify-between ${
                      level === p.id
                        ? 'bg-zinc-100 border-zinc-100 text-zinc-950 shadow-subtle'
                        : 'bg-surface-100 border-border text-zinc-300 hover:border-zinc-500'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold">{p.title}</span>
                        <span
                          className={`text-[9px] font-mono px-1 py-0.5 rounded ${
                            level === p.id ? 'bg-zinc-300 text-zinc-950' : 'bg-surface-50 text-zinc-400'
                          }`}
                        >
                          {p.tag}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] leading-relaxed ${
                          level === p.id ? 'text-zinc-700' : 'text-zinc-400'
                        }`}
                      >
                        {p.desc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Progress bar when compressing */}
              {isCompressing && progress && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                    <span className="truncate max-w-[80%]">{progress.message}</span>
                    <span>{progress.percentage}%</span>
                  </div>
                  <div className="w-full bg-surface-100 rounded-full h-1.5 overflow-hidden border border-border/60">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-300 ease-out"
                      style={{ width: `${progress.percentage}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Action Button */}
              <button
                onClick={handleCompress}
                disabled={isCompressing}
                className="w-full py-2.5 btn-primary text-xs flex items-center justify-center gap-2 cursor-pointer shadow-subtle mt-2"
              >
                {isCompressing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{progress?.message || t('Mengompresi di RAM...', 'Compressing in RAM...')}</span>
                  </>
                ) : (
                  <span>
                    {t('Kompres Dokumen', 'Compress Document')} ({level.toUpperCase()})
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Result Modal */}
      {result && selectedFile && (
        <ResultModal
          isOpen={showResultModal}
          onClose={() => setShowResultModal(false)}
          onDownload={() => downloadBlob(result.blob, resultFilename)}
          onReset={handleReset}
          title={
            result.reductionPercentage > 0
              ? t('Dokumen Office Berhasil Dikompresi', 'Office Document Successfully Compressed')
              : t('Dokumen Sudah Optimal', 'Document Already Optimal')
          }
          filename={resultFilename}
          fileSize={result.compressedSize}
          stats={[
            { label: t('Tipe Dokumen', 'Document Type'), value: result.docLabel },
            { label: t('Ukuran Awal', 'Original Size'), value: formatBytes(result.originalSize) },
            { label: t('Ukuran Baru', 'Compressed Size'), value: formatBytes(result.compressedSize) },
            {
              label: t('Penghematan', 'Reduction'),
              value:
                result.reductionPercentage > 0
                  ? `-${result.reductionPercentage}%`
                  : t('0% (Sudah paling optimal)', '0% (Already optimal)'),
            },
            ...(result.fontsRemoved
              ? [{ label: t('Font Tersemat', 'Embedded Fonts'), value: `${result.fontCount} ${t('font dibersihkan', 'fonts removed')}` }]
              : []),
            {
              label: t('Gambar Dioptimalkan', 'Images Optimized'),
              value: `${result.optimizedImageCount} ${t('dari', 'of')} ${result.imageCount}`,
            },
            { label: 'Preset', value: level.toUpperCase() },
          ]}
          downloadLabel={t('Unduh Dokumen Terkompresi', 'Download Compressed Document')}
        />
      )}
    </div>
  );
}
