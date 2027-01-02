import React, { useMemo, useRef, useState } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { PageThumbnail } from '@/components/PageThumbnail';
import { ResultModal } from '@/components/ResultModal';
import {
  fileToUint8Array,
  downloadBlob,
  downloadUint8Array,
  downloadMultipleFiles,
  formatBytes,
  getTimestampString,
} from '@/lib/utils';
import {
  getPdfPageCount,
  organizePdf,
  parsePageRanges,
  fragmentPdfByGroups,
  createZipFromFragments,
  PageAction,
  FragmentFile,
} from '@/lib/pdf-engine';
import { renderPdfPageToDataUrl } from '@/lib/pdf-renderer';
import { useI18n } from '@/lib/i18n';
import {
  FileText,
  ImagePlus,
  RotateCw,
  RotateCcw,
  Save,
  RefreshCw,
  Loader2,
  Scissors,
  Layers,
  FilePlus2,
  ArrowLeftRight,
  Copy,
  Trash2,
  Undo2,
  Download,
  FileArchive,
  CheckSquare,
} from 'lucide-react';

type OrganizerTab = 'organize' | 'fragment';
type FragmentMode = 'single' | 'chunk' | 'ranges' | 'selected';

export function OrganizerView() {
  const { t } = useI18n();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawPdfBytes, setRawPdfBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<PageAction[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<OrganizerTab>('organize');

  // Drag-and-drop state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Organize / Export state
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedResult, setProcessedResult] = useState<{ bytes: Uint8Array; filename: string; pageCount: number } | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);

  // Fragmentation state
  const [fragmentMode, setFragmentMode] = useState<FragmentMode>('single');
  const [chunkSize, setChunkSize] = useState<number>(2);
  const [rangesInput, setRangesInput] = useState<string>('1-2, 3-4');
  const [fragmentResults, setFragmentResults] = useState<FragmentFile[]>([]);
  const [isFragmenting, setIsFragmenting] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number } | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);

  const activePages = useMemo(() => pages.filter((p) => !p.isDeleted), [pages]);
  const deletedCount = pages.length - activePages.length;
  const selectedActiveCount = useMemo(
    () => activePages.filter((p) => selectedIds.has(p.id)).length,
    [activePages, selectedIds]
  );

  // Compute fragmentation groups dynamically for live preview & execution
  const fragmentPlan = useMemo(() => {
    if (activePages.length === 0) return [];
    const groups: Array<{ label: string; pageRangeLabel: string; pages: PageAction[]; suffix: string }> = [];

    if (fragmentMode === 'single') {
      const padWidth = String(activePages.length).length;
      activePages.forEach((page, idx) => {
        const num = idx + 1;
        const padded = String(num).padStart(padWidth, '0');
        groups.push({
          label: `Page ${num}`,
          pageRangeLabel: `Page ${num}`,
          pages: [page],
          suffix: `page_${padded}`,
        });
      });
    } else if (fragmentMode === 'chunk') {
      const safeChunk = Math.max(1, chunkSize || 1);
      for (let i = 0; i < activePages.length; i += safeChunk) {
        const slice = activePages.slice(i, i + safeChunk);
        const startPage = i + 1;
        const endPage = i + slice.length;
        const partNum = Math.floor(i / safeChunk) + 1;
        groups.push({
          label: `Part ${partNum}`,
          pageRangeLabel: startPage === endPage ? `Page ${startPage}` : `Pages ${startPage}-${endPage}`,
          pages: slice,
          suffix: `part_${partNum}_p${startPage}-${endPage}`,
        });
      }
    } else if (fragmentMode === 'ranges') {
      const parsed = parsePageRanges(rangesInput, activePages.length);
      parsed.forEach((pageNums, idx) => {
        const slice = pageNums.map((n) => activePages[n - 1]).filter(Boolean);
        if (slice.length === 0) return;
        const first = pageNums[0];
        const last = pageNums[pageNums.length - 1];
        groups.push({
          label: `Range ${idx + 1}`,
          pageRangeLabel: first === last ? `Page ${first}` : `Pages ${first}-${last}`,
          pages: slice,
          suffix: `p${first}-${last}`,
        });
      });
    } else if (fragmentMode === 'selected') {
      const selectedList = activePages
        .map((p, idx) => ({ page: p, num: idx + 1 }))
        .filter((item) => selectedIds.has(item.page.id));
      selectedList.forEach(({ page, num }) => {
        groups.push({
          label: `Page ${num}`,
          pageRangeLabel: `Page ${num}`,
          pages: [page],
          suffix: `page_${num}`,
        });
      });
    }

    return groups;
  }, [activePages, fragmentMode, chunkSize, rangesInput, selectedIds]);

  // Map each PageAction id -> fragment badge (e.g. "Part 1") when in Fragment tab
  const fragmentBadgeById = useMemo(() => {
    const map = new Map<string, string>();
    if (activeTab !== 'fragment') return map;
    fragmentPlan.forEach((group, idx) => {
      const badge = fragmentMode === 'single' ? `PDF ${idx + 1}` : group.label;
      group.pages.forEach((p) => map.set(p.id, badge));
    });
    return map;
  }, [activeTab, fragmentPlan, fragmentMode]);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    setSelectedFile(file);
    setSelectedIds(new Set());
    setFragmentResults([]);
    setProcessedResult(null);

    try {
      const bytes = await fileToUint8Array(file);
      setRawPdfBytes(bytes);
      const count = await getPdfPageCount(bytes);

      const initialPages: PageAction[] = [];
      for (let i = 0; i < count; i++) {
        initialPages.push({
          id: `p-${i + 1}-${Date.now()}`,
          pageNumber: i + 1,
          originalIndex: i,
          rotateAngle: 0,
          isDeleted: false,
          sourceType: 'pdf',
        });
      }
      setPages(initialPages);

      // Default range hint based on loaded document size
      if (count >= 4) {
        const mid = Math.ceil(count / 2);
        setRangesInput(`1-${mid}, ${mid + 1}-${count}`);
      } else {
        setRangesInput(`1-${count}`);
      }

      // Render thumbnails asynchronously
      for (let i = 0; i < count; i++) {
        renderPdfPageToDataUrl(bytes, i + 1).then((url) => {
          setPages((prev) =>
            prev.map((p) => (p.originalIndex === i ? { ...p, thumbnailUrl: url } : p))
          );
        });
      }
    } catch (err) {
      alert(`Failed to load PDF: ${err}`);
    }
  };

  // Selection helpers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectPreset = (preset: 'all' | 'none' | 'odd' | 'even' | 'invert') => {
    if (preset === 'none') {
      setSelectedIds(new Set());
      return;
    }
    if (preset === 'all') {
      setSelectedIds(new Set(activePages.map((p) => p.id)));
      return;
    }
    if (preset === 'odd') {
      setSelectedIds(new Set(activePages.filter((_, i) => i % 2 === 0).map((p) => p.id)));
      return;
    }
    if (preset === 'even') {
      setSelectedIds(new Set(activePages.filter((_, i) => i % 2 === 1).map((p) => p.id)));
      return;
    }
    if (preset === 'invert') {
      setSelectedIds((prev) => new Set(activePages.filter((p) => !prev.has(p.id)).map((p) => p.id)));
    }
  };

  // Single-page operations
  const handleRotateCw = (id: string) => {
    setFragmentResults([]);
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotateAngle: (p.rotateAngle + 90) % 360 } : p))
    );
  };

  const handleRotateCcw = (id: string) => {
    setFragmentResults([]);
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotateAngle: (p.rotateAngle + 270) % 360 } : p))
    );
  };

  const handleToggleDelete = (id: string) => {
    setFragmentResults([]);
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isDeleted: !p.isDeleted } : p))
    );
    setSelectedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleDuplicatePage = (id: string) => {
    setFragmentResults([]);
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx < 0) return prev;
      const source = prev[idx];
      const copy: PageAction = {
        ...source,
        id: `${source.id}-copy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleMovePage = (id: string, direction: -1 | 1) => {
    setFragmentResults([]);
    setPages((prev) => {
      const index = prev.findIndex((page) => page.id === id);
      const targetIndex = index + direction;
      if (index < 0 || targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  // Drag-and-drop handlers
  const handleDragStart = (id: string) => setDraggedId(id);

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    if (draggedId && draggedId !== id) {
      setDragOverId(id);
    }
  };

  const handleDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    setFragmentResults([]);
    setPages((prev) => {
      const fromIdx = prev.findIndex((p) => p.id === draggedId);
      const toIdx = prev.findIndex((p) => p.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  // Batch operations (apply to selected pages if any, otherwise all active pages)
  const handleBatchRotate = (angle: number) => {
    setFragmentResults([]);
    const useSelection = selectedActiveCount > 0;
    setPages((prev) =>
      prev.map((p) => {
        if (p.isDeleted) return p;
        if (useSelection && !selectedIds.has(p.id)) return p;
        return { ...p, rotateAngle: (p.rotateAngle + angle) % 360 };
      })
    );
  };

  const handleBatchDuplicate = () => {
    if (selectedActiveCount === 0) return;
    setFragmentResults([]);
    setPages((prev) => {
      const next: PageAction[] = [];
      for (const p of prev) {
        next.push(p);
        if (!p.isDeleted && selectedIds.has(p.id)) {
          next.push({
            ...p,
            id: `${p.id}-copy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          });
        }
      }
      return next;
    });
  };

  const handleBatchDelete = () => {
    if (selectedActiveCount === 0) return;
    setFragmentResults([]);
    setPages((prev) =>
      prev.map((p) => (selectedIds.has(p.id) ? { ...p, isDeleted: true } : p))
    );
    setSelectedIds(new Set());
  };

  const handleRestoreAll = () => {
    setFragmentResults([]);
    setPages((prev) => prev.map((p) => ({ ...p, isDeleted: false })));
  };

  const handleReverseOrder = () => {
    setFragmentResults([]);
    setPages((prev) => [...prev].reverse());
  };

  const handleInsertBlankPage = () => {
    setFragmentResults([]);
    const blankPage: PageAction = {
      id: `blank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pageNumber: 0,
      originalIndex: -1,
      rotateAngle: 0,
      isDeleted: false,
      sourceType: 'blank',
      blankSize: [595.28, 841.89],
    };
    setPages((prev) => [...prev, blankPage]);
  };

  const handleImagesSelected = async (files: FileList | null) => {
    if (!files?.length) return;
    setFragmentResults([]);
    const imageFiles = Array.from(files).filter((file) => file.type === 'image/jpeg' || file.type === 'image/png');
    if (imageFiles.length !== files.length) {
      alert('Only JPG and PNG can be inserted as PDF pages for now.');
    }

    try {
      const imagePages = await Promise.all(imageFiles.map(async (file, index): Promise<PageAction> => ({
        id: `image-${Date.now()}-${index}`,
        pageNumber: 0,
        originalIndex: -1,
        rotateAngle: 0,
        isDeleted: false,
        sourceType: 'image',
        imageData: await fileToUint8Array(file),
        imageMimeType: file.type as 'image/jpeg' | 'image/png',
        thumbnailUrl: URL.createObjectURL(file),
      })));
      setPages((prev) => [...prev, ...imagePages]);
    } catch (err) {
      alert(`Failed to insert image: ${err}`);
    } finally {
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  // Export full organized PDF or extract only selected pages into 1 PDF
  const handleExportPdf = async (onlySelected = false) => {
    if (!rawPdfBytes) return;
    const targetPages = onlySelected
      ? activePages.filter((p) => selectedIds.has(p.id))
      : activePages;

    if (targetPages.length === 0) {
      alert('No pages selected to export.');
      return;
    }

    setIsProcessing(true);
    try {
      const organizedBytes = await organizePdf(rawPdfBytes, targetPages);
      const base = selectedFile?.name.replace(/\.pdf$/i, '') || 'document';
      const filename = onlySelected ? `${base}_extracted.pdf` : `${base}_organized.pdf`;
      setProcessedResult({ bytes: organizedBytes, filename, pageCount: targetPages.length });
      setShowResultModal(true);
    } catch (err) {
      alert(`Failed to export PDF: ${err}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Fragment into multiple PDFs
  const handleFragmentPdf = async () => {
    if (!rawPdfBytes || !selectedFile) return;
    if (fragmentPlan.length === 0) {
      alert('No valid pages or ranges to fragment.');
      return;
    }

    setIsFragmenting(true);
    setFragmentResults([]);
    try {
      const baseName = selectedFile.name.replace(/\.pdf$/i, '');
      const results = await fragmentPdfByGroups(rawPdfBytes, fragmentPlan, baseName);
      setFragmentResults(results);
    } catch (err) {
      alert(`Failed to fragment PDF: ${err}`);
    } finally {
      setIsFragmenting(false);
    }
  };

  const handleDownloadAllDirect = async () => {
    if (fragmentResults.length === 0) return;
    setDownloadProgress({ done: 0, total: fragmentResults.length });
    try {
      await downloadMultipleFiles(
        fragmentResults.map((f) => ({ bytes: f.bytes, filename: f.filename })),
        (done, total) => setDownloadProgress({ done, total }),
        220
      );
    } finally {
      setTimeout(() => setDownloadProgress(null), 600);
    }
  };

  const handleDownloadZipFallback = async () => {
    if (fragmentResults.length === 0 || !selectedFile) return;
    const baseName = selectedFile.name.replace(/\.pdf$/i, '');
    const zipBlob = await createZipFromFragments(fragmentResults);
    downloadBlob(zipBlob, `${baseName}_fragments_${getTimestampString()}.zip`);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setRawPdfBytes(null);
    setPages([]);
    setSelectedIds(new Set());
    setProcessedResult(null);
    setFragmentResults([]);
    setDownloadProgress(null);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-zinc-400 text-xs font-mono mb-1">
          <FileText className="w-3.5 h-3.5" />
          <span>{t('MODUL / ATUR & PECAH PDF', 'MODULE / PDF ORGANIZER & FRAGMENTATION')}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-rose-400">
          {t('Atur & Pecah Halaman PDF Visual', 'Visual PDF Organizer & Fragmentation')}
        </h1>
        <p className="text-sm sm:text-base text-zinc-400">
          {t(
            'Susun ulang (drag & drop), putar, duplikat, sisipkan halaman, ekstrak pilihan, atau pecah menjadi banyak PDF langsung tanpa ZIP — 100% di memori browser.',
            'Reorder (drag & drop), rotate, duplicate, insert pages, extract selections, or fragment into multiple direct PDFs — 100% in browser memory.'
          )}
        </p>
      </div>

      {!selectedFile ? (
        <Dropzone
          onFilesSelected={handleFilesSelected}
          multiple={false}
          accept="application/pdf"
          title={t('Pilih atau seret file PDF', 'Select or drop a PDF file')}
          subtitle={t('Thumbnail halaman akan dibuat secara lokal di memori', 'Page thumbnails will be generated locally in memory')}
        />
      ) : (
        <div className="space-y-4">
          {/* File Info + Mode Switcher */}
          <div className="p-3.5 rounded-xl bg-surface-200 border border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-surface-100 border border-border flex items-center justify-center text-zinc-300 flex-shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate max-w-xs sm:max-w-md">{selectedFile.name}</p>
                <p className="text-[11px] font-mono text-zinc-400">
                  {activePages.length} {t('dari', 'of')} {pages.length} {t('halaman aktif', 'pages active')}
                  {selectedActiveCount > 0 && (
                    <span className="text-emerald-400 ml-2">• {selectedActiveCount} {t('dipilih', 'selected')}</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Mode Tabs */}
              <div className="inline-flex rounded-lg bg-surface-100 p-1 border border-border">
                <button
                  onClick={() => setActiveTab('organize')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                    activeTab === 'organize'
                      ? 'bg-surface-300 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t('Atur & Edit', 'Organize & Edit')}</span>
                </button>
                <button
                  onClick={() => setActiveTab('fragment')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                    activeTab === 'fragment'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{t('Pecah / Fragmentasi', 'Fragment / Split')}</span>
                </button>
              </div>

              <button
                onClick={handleReset}
                className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t('Ganti File', 'Change File')}</span>
              </button>
            </div>
          </div>

          {/* Selection Presets Bar (shared across both tabs) */}
          <div className="px-3.5 py-2.5 rounded-xl bg-surface-200/70 border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-mono text-zinc-400 flex items-center gap-1 mr-1">
                <CheckSquare className="w-3.5 h-3.5" />
                {t('Pilih:', 'Select:')}
              </span>
              {([
                { id: 'all', label: t('Semua', 'All') },
                { id: 'none', label: t('Kosongkan', 'None') },
                { id: 'odd', label: t('Ganjil', 'Odd') },
                { id: 'even', label: t('Genap', 'Even') },
                { id: 'invert', label: t('Balik', 'Invert') },
              ] as const).map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => selectPreset(preset.id)}
                  className="px-2 py-1 rounded bg-surface-100 border border-border hover:border-zinc-500 text-zinc-300 hover:text-white text-[11px] transition cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-zinc-500 font-mono">
              {t('Tips: Seret kartu untuk ubah urutan • Klik thumbnail untuk memilih', 'Tip: Drag cards to reorder • Click thumbnail to select')}
            </span>
          </div>

          {/* TAB 1: ORGANIZE & EDIT */}
          {activeTab === 'organize' && (
            <div className="p-3.5 rounded-xl bg-surface-200 border border-border flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  className="hidden"
                  onChange={(event) => void handleImagesSelected(event.target.files)}
                />
                <button
                  onClick={() => imageInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{t('Sisipkan Gambar', 'Insert Images')}</span>
                </button>

                <button
                  onClick={handleInsertBlankPage}
                  className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>{t('Halaman Kosong', 'Blank Page')}</span>
                </button>

                <button
                  onClick={handleReverseOrder}
                  className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{t('Balik Urutan', 'Reverse')}</span>
                </button>

                <button
                  onClick={() => handleBatchRotate(270)}
                  className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
                  title={selectedActiveCount > 0 ? t('Putar halaman terpilih -90°', 'Rotate selected -90°') : t('Putar semua -90°', 'Rotate all -90°')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{selectedActiveCount > 0 ? `${t('Putar', 'Rotate')} (${selectedActiveCount})` : t('Putar Semua', 'Rotate All')} -90°</span>
                </button>

                <button
                  onClick={() => handleBatchRotate(90)}
                  className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
                  title={selectedActiveCount > 0 ? t('Putar halaman terpilih +90°', 'Rotate selected +90°') : t('Putar semua +90°', 'Rotate all +90°')}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{selectedActiveCount > 0 ? `${t('Putar', 'Rotate')} (${selectedActiveCount})` : t('Putar Semua', 'Rotate All')} +90°</span>
                </button>

                {selectedActiveCount > 0 && (
                  <>
                    <button
                      onClick={handleBatchDuplicate}
                      className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t('Duplikat', 'Duplicate')} ({selectedActiveCount})</span>
                    </button>

                    <button
                      onClick={handleBatchDelete}
                      className="px-2.5 py-1.5 rounded-md bg-rose-950/60 border border-rose-800/60 hover:bg-rose-900/70 text-rose-200 text-xs flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Hapus', 'Delete')} ({selectedActiveCount})</span>
                    </button>
                  </>
                )}

                {deletedCount > 0 && (
                  <button
                    onClick={handleRestoreAll}
                    className="px-2.5 py-1.5 rounded-md bg-emerald-950/50 border border-emerald-800/50 hover:bg-emerald-900/60 text-emerald-300 text-xs flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>{t('Pulihkan', 'Restore')} ({deletedCount})</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedActiveCount > 0 && (
                  <button
                    onClick={() => void handleExportPdf(true)}
                    disabled={isProcessing}
                    className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('Ekstrak Pilihan', 'Extract Selected')} ({selectedActiveCount})</span>
                  </button>
                )}

                <button
                  onClick={() => void handleExportPdf(false)}
                  disabled={isProcessing || activePages.length === 0}
                  className="px-3.5 py-1.5 rounded-md btn-primary text-xs flex items-center gap-1.5 cursor-pointer shadow-subtle"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('Menyimpan...', 'Saving...')}</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>{t('Ekspor PDF', 'Export PDF')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: FRAGMENT / SPLIT */}
          {activeTab === 'fragment' && (
            <div className="p-4 rounded-xl bg-surface-200 border border-border space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'single', label: t('Tiap Halaman (1 per 1)', 'Every Page (1 by 1)') },
                    { id: 'chunk', label: t('Tiap N Halaman', 'Every N Pages') },
                    { id: 'ranges', label: t('Rentang Kustom', 'Custom Ranges') },
                    { id: 'selected', label: `${t('Halaman Terpilih', 'Selected Pages')} (${selectedActiveCount})` },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => {
                        setFragmentMode(mode.id as FragmentMode);
                        setFragmentResults([]);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                        fragmentMode === mode.id
                          ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                          : 'bg-surface-100 border-border text-zinc-400 hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => void handleFragmentPdf()}
                  disabled={isFragmenting || fragmentPlan.length === 0}
                  className="px-4 py-2 rounded-md btn-primary text-xs font-medium flex items-center gap-2 cursor-pointer shadow-subtle disabled:opacity-40"
                >
                  {isFragmenting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('Memecah PDF...', 'Fragmenting...')}</span>
                    </>
                  ) : (
                    <>
                      <Scissors className="w-3.5 h-3.5" />
                      <span>
                        {t(
                          `Pecah Jadi ${fragmentPlan.length} PDF`,
                          `Fragment into ${fragmentPlan.length} PDF${fragmentPlan.length !== 1 ? 's' : ''}`
                        )}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* Mode-specific controls */}
              {fragmentMode === 'chunk' && (
                <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-surface-100 border border-border/80 text-xs">
                  <span className="text-zinc-300 font-medium">Pages per PDF fragment:</span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 5, 10].map((n) => (
                      <button
                        key={n}
                        onClick={() => {
                          setChunkSize(n);
                          setFragmentResults([]);
                        }}
                        className={`px-2.5 py-1 rounded border font-mono text-xs cursor-pointer ${
                          chunkSize === n
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : 'bg-surface-200 border-border text-zinc-400 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, activePages.length)}
                    value={chunkSize}
                    onChange={(e) => {
                      setChunkSize(Math.max(1, parseInt(e.target.value || '1', 10)));
                      setFragmentResults([]);
                    }}
                    className="w-20 px-2.5 py-1 rounded bg-surface-200 border border-border text-white font-mono text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              {fragmentMode === 'ranges' && (
                <div className="p-3 rounded-lg bg-surface-100 border border-border/80 space-y-1.5 text-xs">
                  <label className="block text-zinc-300 font-medium">
                    Page ranges (comma-separated, relative to {activePages.length} active pages):
                  </label>
                  <input
                    type="text"
                    value={rangesInput}
                    onChange={(e) => {
                      setRangesInput(e.target.value);
                      setFragmentResults([]);
                    }}
                    placeholder="e.g. 1-3, 4-6, 7"
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-border text-white font-mono text-xs focus:outline-none focus:border-indigo-500"
                  />
                  <p className="text-[11px] text-zinc-400 font-mono">
                    Each range creates an independent PDF file (e.g., 1-2, 3-5, 6).
                  </p>
                </div>
              )}

              {fragmentMode === 'selected' && selectedActiveCount === 0 && (
                <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-800/50 text-amber-200 text-xs">
                  Select one or more pages in the grid below to split each selected page into its own PDF.
                </div>
              )}

              {/* Fragmentation Results Panel (Direct Multi-PDF Download, NO forced ZIP) */}
              {fragmentResults.length > 0 && (
                <div className="p-4 rounded-xl bg-surface-100 border border-indigo-500/40 space-y-3 animate-fade-in">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
                    <div>
                      <h3 className="text-xs font-semibold text-white uppercase tracking-wider font-mono">
                        {t(
                          `Siap: ${fragmentResults.length} File PDF`,
                          `Ready: ${fragmentResults.length} PDF File${fragmentResults.length !== 1 ? 's' : ''}`
                        )}
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        {t(
                          'Unduh semua PDF langsung sekaligus atau pilih file satu per satu di bawah.',
                          'Download all PDFs directly at once or pick individual files below.'
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => void handleDownloadAllDirect()}
                        disabled={downloadProgress !== null}
                        className="px-3.5 py-1.5 rounded-md btn-primary text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-subtle"
                      >
                        {downloadProgress ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{t('Mengunduh', 'Downloading')} {downloadProgress.done}/{downloadProgress.total}...</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            <span>{t(`Unduh Semua (${fragmentResults.length} PDF)`, `Download All (${fragmentResults.length} PDFs)`)}</span>
                          </>
                        )}
                      </button>

                      {fragmentResults.length > 1 && (
                        <button
                          onClick={() => void handleDownloadZipFallback()}
                          className="px-2.5 py-1.5 rounded-md btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
                          title="Optional: package all PDFs into a ZIP archive"
                        >
                          <FileArchive className="w-3.5 h-3.5" />
                          <span>ZIP</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
                    {fragmentResults.map((frag) => (
                      <div
                        key={frag.id}
                        className="p-2.5 rounded-lg bg-surface-200 border border-border flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-white text-[11px] font-medium block truncate" title={frag.filename}>
                            {frag.label} ({frag.pageRangeLabel})
                          </span>
                          <span className="text-[10px] text-zinc-400 font-mono">
                            {formatBytes(frag.bytes.byteLength)}
                          </span>
                        </div>

                        <button
                          onClick={() => downloadUint8Array(frag.bytes, frag.filename)}
                          title={`Download ${frag.filename}`}
                          className="px-2 py-1 rounded bg-surface-50 border border-border hover:border-zinc-400 text-zinc-200 hover:text-white text-[11px] font-medium flex items-center gap-1 transition cursor-pointer flex-shrink-0"
                        >
                          <Download className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Thumbnail Grid */}
          <div className="p-4 rounded-xl bg-surface-200 border border-border">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {pages.map((p, idx) => (
                <PageThumbnail
                  key={p.id}
                  action={p}
                  displayNumber={idx + 1}
                  isSelected={selectedIds.has(p.id)}
                  fragmentBadge={fragmentBadgeById.get(p.id)}
                  isDragOver={dragOverId === p.id}
                  onToggleSelect={toggleSelect}
                  onRotateCw={handleRotateCw}
                  onRotateCcw={handleRotateCcw}
                  onToggleDelete={handleToggleDelete}
                  onDuplicate={handleDuplicatePage}
                  onMove={handleMovePage}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onDragEnd={handleDragEnd}
                  canMovePrevious={idx > 0}
                  canMoveNext={idx < pages.length - 1}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Result Modal for single organized/extracted PDF */}
      {processedResult && (
        <ResultModal
          isOpen={showResultModal}
          onClose={() => setShowResultModal(false)}
          onDownload={() => downloadUint8Array(processedResult.bytes, processedResult.filename)}
          onReset={handleReset}
          title={t('Dokumen berhasil diekspor', 'Document successfully exported')}
          filename={processedResult.filename}
          fileSize={processedResult.bytes.byteLength}
          stats={[
            { label: t('Halaman asli', 'Original pages'), value: pages.length },
            { label: t('Halaman diekspor', 'Exported pages'), value: processedResult.pageCount },
          ]}
          downloadLabel={t('Unduh PDF', 'Download PDF')}
        />
      )}
    </div>
  );
}
