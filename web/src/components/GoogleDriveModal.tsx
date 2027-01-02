import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  FolderUp,
  Link as LinkIcon,
  Loader2,
  AlertCircle,
  Key,
  Check,
  Settings,
  ExternalLink,
  HardDrive,
  Folder,
  FileText,
  Image as ImageIcon,
  Search,
  ChevronRight,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import {
  hasEnvGoogleConfig,
  getSavedGoogleConfig,
  saveGoogleConfig,
  loadGoogleIdentityScript,
  requestGoogleAccessToken,
  browseDriveFolder,
  fetchDriveFilesIntoMemory,
  importFromDriveUrl,
  type GoogleDriveBrowserItem,
  type GoogleDriveSelectedDoc,
} from '@/lib/google-drive';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFilesImported: (files: File[]) => void;
  acceptMimeType?: string; // e.g. 'application/pdf', 'image/*'
}

type ActiveTab = 'link' | 'browse';

interface BreadcrumbItem {
  id: string;
  name: string;
}

const FOLDER_MIME = 'application/vnd.google-apps.folder';

function formatFileSize(bytes?: number): string {
  if (!bytes || Number.isNaN(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GoogleDriveModal({
  isOpen,
  onClose,
  onFilesImported,
  acceptMimeType = 'application/pdf',
}: GoogleDriveModalProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('link');
  const [driveUrl, setDriveUrl] = useState('');

  const [clientId, setClientId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showConfig, setShowConfig] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Custom Drive Browser state
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([{ id: 'root', name: 'My Drive' }]);
  const [items, setItems] = useState<GoogleDriveBrowserItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [selectedMap, setSelectedMap] = useState<Record<string, GoogleDriveSelectedDoc>>({});

  useEffect(() => {
    if (isOpen) {
      const saved = getSavedGoogleConfig();
      setClientId(saved.clientId);
      setApiKey(saved.apiKey);
      setErrorMessage('');
      setStatusMessage('');
      setIsLoading(false);
      setDriveUrl('');
      setShowConfig(!saved.apiKey && !saved.clientId);
    }
  }, [isOpen]);

  const loadFolder = useCallback(
    async (token: string, folderId: string, searchQuery = '', appendPageToken?: string) => {
      setIsBrowsing(true);
      setErrorMessage('');
      try {
        const result = await browseDriveFolder(token, {
          folderId,
          mimeFilter: acceptMimeType,
          searchQuery,
          pageToken: appendPageToken,
        });
        setItems((prev) => (appendPageToken ? [...prev, ...result.items] : result.items));
        setNextPageToken(result.nextPageToken);
      } catch (err: any) {
        if (err?.status === 401) {
          setAccessToken(null);
          setItems([]);
          setErrorMessage('Sesi Google Drive berakhir. Silakan hubungkan kembali.');
        } else {
          setErrorMessage(err?.message || 'Gagal memuat daftar file Google Drive.');
        }
      } finally {
        setIsBrowsing(false);
      }
    },
    [acceptMimeType],
  );

  // Load current folder automatically when accessToken or active folder changes
  const currentFolderId = breadcrumbs[breadcrumbs.length - 1]?.id || 'root';
  useEffect(() => {
    if (isOpen && activeTab === 'browse' && accessToken) {
      loadFolder(accessToken, currentFolderId, activeSearch);
    }
  }, [isOpen, activeTab, accessToken, currentFolderId, activeSearch, loadFolder]);

  if (!isOpen) return null;

  // 1. Handle Import from Direct Link (File or Folder)
  const handleImportByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveUrl.trim()) return;

    const currentConfig = getSavedGoogleConfig();
    const effectiveApiKey = apiKey.trim() || currentConfig.apiKey;

    if (!effectiveApiKey) {
      setShowConfig(true);
      setErrorMessage('Google API Key is required to fetch files.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    setStatusMessage('Resolving Google Drive link...');

    try {
      saveGoogleConfig({ clientId, apiKey: effectiveApiKey });
      const files = await importFromDriveUrl(
        driveUrl,
        effectiveApiKey,
        accessToken || undefined,
        acceptMimeType,
        (curr, total, name) => {
          setStatusMessage(`Downloading file ${curr} of ${total}: ${name}`);
        },
      );

      setIsLoading(false);
      onFilesImported(files);
      onClose();
    } catch (err: any) {
      console.error('Google Drive Link Import Error:', err);
      setErrorMessage(err?.message || 'Failed to import files from Google Drive link.');
      setIsLoading(false);
    }
  };

  // 2. Single-step OAuth sign-in for Custom Drive Browser
  const handleConnectDrive = async () => {
    const currentConfig = getSavedGoogleConfig();
    const effectiveClientId = clientId.trim() || currentConfig.clientId;

    if (!effectiveClientId) {
      setShowConfig(true);
      setErrorMessage('Google Client ID is required.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    setStatusMessage('Menghubungkan ke Google Account...');

    try {
      await loadGoogleIdentityScript();
      setStatusMessage('Pilih akun Google pada jendela popup...');
      const token = await requestGoogleAccessToken(effectiveClientId);

      setAccessToken(token);
      setBreadcrumbs([{ id: 'root', name: 'My Drive' }]);
      setSelectedMap({});
      setActiveSearch('');
      setSearchInput('');
      setIsLoading(false);
      setStatusMessage('');
    } catch (err: any) {
      console.error('Google Drive OAuth error:', err);
      setErrorMessage(
        err?.message ||
          err?.details ||
          'Gagal menghubungkan ke Google Drive. Pastikan origin URL sudah terdaftar di Google Cloud Console.',
      );
      setIsLoading(false);
    }
  };

  const handleToggleSelect = (item: GoogleDriveBrowserItem) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[item.id]) {
        delete next[item.id];
      } else {
        next[item.id] = {
          id: item.id,
          name: item.name,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
        };
      }
      return next;
    });
  };

  const handleOpenFolder = (folder: GoogleDriveBrowserItem) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleJumpBreadcrumb = (index: number) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleImportSelected = async () => {
    const selectedDocs = Object.values(selectedMap);
    if (selectedDocs.length === 0 || !accessToken) return;

    const currentConfig = getSavedGoogleConfig();
    const effectiveApiKey = apiKey.trim() || currentConfig.apiKey;

    setIsLoading(true);
    setErrorMessage('');
    setStatusMessage(`Menyiapkan ${selectedDocs.length} item dari Google Drive...`);

    try {
      const downloadedFiles = await fetchDriveFilesIntoMemory(
        selectedDocs,
        effectiveApiKey,
        accessToken,
        acceptMimeType,
        (curr, total, name) => {
          setStatusMessage(`Mengunduh file ${curr} dari ${total}: ${name}`);
        },
      );

      if (downloadedFiles.length === 0) {
        throw new Error('Tidak ada file yang cocok di dalam pilihan tersebut.');
      }

      setIsLoading(false);
      onFilesImported(downloadedFiles);
      onClose();
    } catch (err: any) {
      console.error('Google Drive download error:', err);
      setErrorMessage(err?.message || 'Gagal mengunduh file dari Google Drive.');
      setIsLoading(false);
    }
  };

  const handleSafeClose = () => {
    setIsLoading(false);
    setStatusMessage('');
    onClose();
  };

  const selectedCount = Object.keys(selectedMap).length;
  const isWideBrowse = activeTab === 'browse' && Boolean(accessToken) && !showConfig && !isLoading;

  return (
    <div
      onClick={handleSafeClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${
          isWideBrowse ? 'max-w-2xl' : 'max-w-lg'
        } bg-surface-200 border border-border rounded-xl p-6 shadow-elevated text-zinc-200 transition-all`}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleSafeClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-surface-100 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-surface-100 border border-border flex items-center justify-center text-zinc-100">
            <HardDrive className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Import from Google Drive</h3>
            <p className="text-xs text-zinc-400">Stream documents and entire folders directly to RAM</p>
          </div>
        </div>

        {/* Status / Loading view */}
        {isLoading ? (
          <div className="py-8 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-zinc-300 animate-spin" />
            <p className="text-xs font-mono text-zinc-300 text-center max-w-sm">{statusMessage}</p>
            <span className="text-[10px] text-zinc-500 font-mono">100% Client-Side Direct Memory Stream</span>
            <button
              type="button"
              onClick={() => {
                setIsLoading(false);
                setStatusMessage('');
              }}
              className="mt-2 px-3 py-1.5 rounded-md bg-surface-100 hover:bg-surface-50 border border-border text-xs text-zinc-300 hover:text-white transition cursor-pointer"
            >
              Batalkan
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {errorMessage && (
              <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-900/60 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {!showConfig ? (
              <div className="space-y-4">
                {/* Tabs */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-100 border border-border text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveTab('link')}
                    className={`py-1.5 rounded-md font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeTab === 'link'
                        ? 'bg-zinc-800 text-white shadow-sm'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>Paste Link / Folder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('browse')}
                    className={`py-1.5 rounded-md font-medium transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeTab === 'browse'
                        ? 'bg-zinc-800 text-white shadow-sm'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <FolderUp className="w-3.5 h-3.5" />
                    <span>Browse Drive</span>
                  </button>
                </div>

                {/* Tab 1: Direct Link */}
                {activeTab === 'link' && (
                  <form onSubmit={handleImportByUrl} className="space-y-3">
                    <div>
                      <label className="text-xs font-medium text-zinc-300 block mb-1.5">
                        Google Drive File or Folder Link
                      </label>
                      <input
                        type="url"
                        value={driveUrl}
                        onChange={(e) => setDriveUrl(e.target.value)}
                        placeholder="https://drive.google.com/drive/folders/... or file/d/..."
                        className="w-full px-3 py-2 rounded-lg bg-surface-100 border border-border text-white text-xs focus:outline-none focus:border-zinc-400"
                        required
                      />
                      <p className="text-[11px] text-zinc-400 mt-1.5">
                        Make sure the file or folder sharing is set to{' '}
                        <strong className="text-zinc-200">&quot;Anyone with the link can view&quot;</strong>.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={!driveUrl.trim()}
                      className="w-full py-2.5 btn-primary text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <FolderUp className="w-4 h-4" />
                      <span>Import from Link</span>
                    </button>
                  </form>
                )}

                {/* Tab 2: Custom Drive Browser */}
                {activeTab === 'browse' && !accessToken && (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-lg bg-surface-100 border border-border text-xs text-zinc-300 space-y-2">
                      <p className="font-medium text-white flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-blue-400" />
                        <span>DocuCraft Drive Browser</span>
                      </p>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Login sekali dengan akun Google untuk menjelajahi folder dan memilih file langsung di modal ini. Semua file diproses di RAM browser.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleConnectDrive}
                      className="w-full py-2.5 btn-primary text-xs flex items-center justify-center gap-2 cursor-pointer shadow-subtle"
                    >
                      <FolderUp className="w-4 h-4" />
                      <span>Hubungkan Google Drive</span>
                    </button>
                  </div>
                )}

                {activeTab === 'browse' && accessToken && (
                  <div className="space-y-3">
                    {/* Top Bar: Search + Refresh + Disconnect */}
                    <div className="flex flex-wrap items-center gap-2">
                      <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[180px] relative">
                        <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchInput}
                          onChange={(e) => setSearchInput(e.target.value)}
                          placeholder="Cari nama file di Drive..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface-100 border border-border text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
                        />
                      </form>
                      <button
                        type="button"
                        onClick={() => loadFolder(accessToken, currentFolderId, activeSearch)}
                        title="Refresh folder"
                        className="p-2 rounded-lg bg-surface-100 hover:bg-surface-50 border border-border text-zinc-300 hover:text-white transition cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isBrowsing ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccessToken(null);
                          setItems([]);
                          setSelectedMap({});
                        }}
                        title="Ganti akun Google"
                        className="px-2.5 py-1.5 rounded-lg bg-surface-100 hover:bg-surface-50 border border-border text-xs text-zinc-300 hover:text-white flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Ganti Akun</span>
                      </button>
                    </div>

                    {/* Breadcrumb */}
                    <div className="flex items-center flex-wrap gap-1 text-xs text-zinc-400 px-1">
                      {activeSearch ? (
                        <div className="flex items-center gap-2">
                          <span>
                            Hasil pencarian: <strong className="text-white">&quot;{activeSearch}&quot;</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSearch('');
                              setSearchInput('');
                            }}
                            className="text-emerald-400 hover:underline cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      ) : (
                        breadcrumbs.map((crumb, idx) => (
                          <React.Fragment key={crumb.id}>
                            {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />}
                            <button
                              type="button"
                              onClick={() => handleJumpBreadcrumb(idx)}
                              className={`hover:text-white transition cursor-pointer ${
                                idx === breadcrumbs.length - 1 ? 'text-white font-medium' : 'text-zinc-400'
                              }`}
                            >
                              {crumb.name}
                            </button>
                          </React.Fragment>
                        ))
                      )}
                    </div>

                    {/* File & Folder List */}
                    <div className="h-[280px] overflow-y-auto rounded-lg border border-border bg-surface-100/70 divide-y divide-border/60">
                      {isBrowsing && items.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center gap-2 text-zinc-400 text-xs">
                          <Loader2 className="w-5 h-5 animate-spin text-zinc-300" />
                          <span>Memuat isi Google Drive...</span>
                        </div>
                      ) : items.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                          Tidak ada file atau folder yang cocok di lokasi ini.
                        </div>
                      ) : (
                        items.map((item) => {
                          const isFolder = item.mimeType === FOLDER_MIME;
                          const isChecked = Boolean(selectedMap[item.id]);
                          const isImage = item.mimeType.startsWith('image/');

                          return (
                            <div
                              key={item.id}
                              className={`flex items-center gap-3 px-3 py-2 text-xs transition ${
                                isChecked ? 'bg-emerald-500/10' : 'hover:bg-surface-50/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleSelect(item)}
                                aria-label={`Pilih ${item.name}`}
                                className="w-3.5 h-3.5 rounded border-zinc-600 accent-emerald-500 cursor-pointer shrink-0"
                              />

                              <button
                                type="button"
                                onClick={() => (isFolder ? handleOpenFolder(item) : handleToggleSelect(item))}
                                className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                              >
                                {isFolder ? (
                                  <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                                ) : isImage ? (
                                  <ImageIcon className="w-4 h-4 text-violet-400 shrink-0" />
                                ) : (
                                  <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                                )}
                                <span className="truncate text-zinc-200 hover:text-white font-medium">
                                  {item.name}
                                </span>
                              </button>

                              {isFolder ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenFolder(item)}
                                  className="text-[11px] text-zinc-400 hover:text-white px-2 py-0.5 rounded bg-surface-200 border border-border cursor-pointer shrink-0"
                                >
                                  Buka
                                </button>
                              ) : (
                                <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                                  {formatFileSize(item.sizeBytes)}
                                </span>
                              )}
                            </div>
                          );
                        })
                      )}

                      {nextPageToken && (
                        <div className="p-2 text-center">
                          <button
                            type="button"
                            disabled={isBrowsing}
                            onClick={() => loadFolder(accessToken, currentFolderId, activeSearch, nextPageToken)}
                            className="text-xs text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                          >
                            {isBrowsing ? 'Memuat...' : 'Muat lebih banyak'}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Action Footer */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-zinc-400">
                        {selectedCount > 0 ? (
                          <strong className="text-emerald-400">{selectedCount} item dipilih</strong>
                        ) : (
                          'Centang file atau folder untuk diimpor'
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={selectedCount === 0}
                        onClick={handleImportSelected}
                        className="px-4 py-2 rounded-lg btn-primary text-xs font-medium flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                      >
                        <FolderUp className="w-3.5 h-3.5" />
                        <span>Import {selectedCount > 0 ? `(${selectedCount})` : ''}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-1 flex justify-between items-center text-[11px] text-zinc-500">
                  <span className="font-mono text-[10px]">100% Client-Side Direct Memory</span>
                  {!hasEnvGoogleConfig() && (
                    <button
                      type="button"
                      onClick={() => setShowConfig(true)}
                      className="text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Settings className="w-3 h-3" />
                      <span>Credentials</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between pb-1 border-b border-border">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Google Cloud Credentials</span>
                  </span>
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1"
                  >
                    <span>Google Cloud Console</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Provide your OAuth 2.0 Web Client ID and Google API Key.
                </p>

                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-300 block">Google Client ID</label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="xxxx.apps.googleusercontent.com"
                    className="w-full px-3 py-2 rounded-lg bg-surface-100 border border-border text-white text-xs font-mono focus:outline-none focus:border-zinc-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-300 block">Google API Key (Picker & Drive API)</label>
                  <input
                    type="text"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full px-3 py-2 rounded-lg bg-surface-100 border border-border text-white text-xs font-mono focus:outline-none focus:border-zinc-400"
                  />
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      saveGoogleConfig({ clientId, apiKey });
                      setShowConfig(false);
                      setErrorMessage('');
                    }}
                    className="flex-1 py-2 btn-primary text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save & Continue</span>
                  </button>
                  {(apiKey || clientId) && (
                    <button
                      type="button"
                      onClick={() => setShowConfig(false)}
                      className="px-4 py-2 btn-secondary text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
