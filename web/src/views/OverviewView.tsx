import React from 'react';
import {
  Layers,
  FileText,
  Shield,
  Image as ImageIcon,
  Sparkles,
  ArrowRight,
  Download,
  Minimize2,
  Minimize,
  Hash,
  Printer,
  Camera,
  QrCode,
  Languages,
  BookOpen,
  FileEdit,
  FileArchive,
  PenTool,
  EyeOff,
  FileImage,
  ScanText,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';

interface OverviewViewProps {
  onSelectTool: (toolId: string) => void;
}

export function OverviewView({ onSelectTool }: OverviewViewProps) {
  const { t } = useI18n();

  const toolGroups = [
    {
      id: 'pdf',
      title: t('Alat PDF', 'PDF Tools'),
      description: t('Atur, pecah, optimalkan, dan amankan dokumen PDF.', 'Organize, split, optimize, and secure PDF documents.'),
      tools: [
        {
          id: 'organizer',
          title: t('Atur & Pecah PDF (Fragmentation)', 'PDF Organizer & Fragmentation'),
          description: t(
            'Susun ulang, putar, duplikat, sisipkan halaman/gambar, ekstrak pilihan, atau pecah PDF menjadi banyak file PDF langsung.',
            'Reorder, rotate, duplicate, insert pages/images, extract selections, or fragment PDFs into multiple direct PDFs.'
          ),
          icon: FileText,
          tag: t('Serba Bisa', 'All-in-One'),
        },
        {
          id: 'pdf-signer',
          title: t('Tanda Tangan & E-Materai', 'PDF Signer & Materai'),
          description: t(
            'Bubuhi tanda tangan digital, pasang E-Materai, dan stempel instansi secara presisi dengan penempatan visual.',
            'Add digital signatures, E-Materai, and official stamps with precise live visual placement.'
          ),
          icon: PenTool,
          tag: t('Tanda Tangan', 'Digital Sign'),
        },
        {
          id: 'pdf-redact',
          title: t('Sensor & Redact PDF', 'PDF Redact & Sensor'),
          description: t(
            'Sensor NIK KTP, rekening, dan data sensitif secara permanen (anti-bocor) dengan mode burn-in aman.',
            'Permanently redact ID numbers, bank accounts, and sensitive data with secure anti-leak burn-in.'
          ),
          icon: EyeOff,
          tag: t('Privasi', 'Privacy Shield'),
        },
        {
          id: 'merge',
          title: t('Gabung PDF', 'PDF Merger'),
          description: t(
            'Gabungkan banyak dokumen PDF menjadi satu dengan ukuran kertas terstandar (A4, F4, Letter).',
            'Combine multiple PDF documents into one with standardized paper scales (A4, F4, Letter).'
          ),
          icon: Layers,
          tag: t('Terstandar', 'Standardized'),
        },
        {
          id: 'compress-pdf',
          title: t('Kompres PDF', 'PDF Compressor'),
          description: t(
            'Perkecil ukuran file PDF langsung di RAM dengan preset Ekstrem, Rekomendasi, atau Ringan.',
            'Reduce PDF file weights directly in RAM with Extreme, Recommended, or Mild presets.'
          ),
          icon: Minimize,
          tag: t('Optimasi', 'Optimizer'),
        },
        {
          id: 'page-number',
          title: t('Nomor Halaman PDF', 'Page Numbering'),
          description: t(
            'Tambahkan nomor halaman pada header & footer dengan template kustom, margin, dan opsi lewati sampul.',
            'Insert header & footer page indices with custom templates, offsets, and cover skip options.'
          ),
          icon: Hash,
          tag: t('Esensial', 'Essential'),
        },
        {
          id: 'grayscale',
          title: t('PDF Hitam Putih', 'Grayscale & B&W'),
          description: t(
            'Ubah PDF berwarna menjadi monokrom tajam untuk hemat tinta cetak dan merapikan hasil scan.',
            'Convert color PDFs to crisp monochrome documents to save printer ink and clean up scans.'
          ),
          icon: Printer,
          tag: t('Siap Cetak', 'Print-Ready'),
        },
        {
          id: 'watermark',
          title: t('Watermark PDF', 'PDF Watermark'),
          description: t(
            'Tambahkan stempel teks diagonal transparan dengan pengaturan sudut, opasitas, dan ukuran.',
            'Apply semi-transparent diagonal text stamps with angle, opacity, and size controls.'
          ),
          icon: Shield,
          tag: t('Keamanan', 'Security'),
        },
      ],
    },
    {
      id: 'image',
      title: t('Foto & Gambar', 'Photos & Images'),
      description: t('Siapkan foto, hasil scan, dan gambar untuk kebutuhan dokumen.', 'Prepare photos, scans, and images for documents.'),
      tools: [
        {
          id: 'scanner',
          title: 'Cam Scanner',
          description: t(
            'Foto dokumen dari kamera, deteksi sudut otomatis, luruskan perspektif, dan terapkan filter scan.',
            'Capture documents with your camera, auto-detect corners, warp perspective, and apply scan filters.'
          ),
          icon: Camera,
          tag: 'Camera AI',
        },
        {
          id: 'image-to-text',
          title: t('Gambar ke Teks (OCR)', 'Image to Text (OCR)'),
          description: t(
            'Ekstrak teks dari gambar atau screenshot langsung di browser, tanpa upload server dan siap copy.',
            'Extract text from images or screenshots locally in your browser, ready to copy.'
          ),
          icon: ScanText,
          tag: 'OCR',
        },
        {
          id: 'pas-foto',
          title: t('Studio Pas Foto', 'Pas Foto Studio'),
          description: t(
            'Format foto sesuai standar resmi (2×3, 3×4, 4×6, Paspor) dengan ganti latar Merah/Biru.',
            'Format photos for official ID standards (2×3, 3×4, 4×6, Passport) with Red/Blue backgrounds.'
          ),
          icon: Camera,
          tag: t('Resmi', 'Official'),
        },
        {
          id: 'png-to-jpg',
          title: t('Konversi PNG ke JPG', 'PNG to JPG Converter'),
          description: t(
            'Ubah gambar PNG ke JPEG berkualitas tinggi dengan pilihan warna latar solid untuk transparansi.',
            'Convert PNG images to high-quality JPEG with clean solid background handling for transparency.'
          ),
          icon: ImageIcon,
          tag: t('Konversi', 'Conversion'),
        },
        {
          id: 'compress-image',
          title: t('Kompres Gambar', 'Image Compressor'),
          description: t(
            'Perkecil ukuran file gambar langsung di memori browser dengan kontrol kualitas dan dimensi.',
            'Reduce image file weights directly in browser memory with quality and dimension constraints.'
          ),
          icon: Minimize2,
          tag: t('Optimasi', 'Optimization'),
        },
      ],
    },
    {
      id: 'convert',
      title: t('Konversi & Office', 'Convert & Office'),
      description: t(
        'Ubah dan optimalkan dokumen Office (Word, PowerPoint, Excel) serta PDF secara lokal.',
        'Convert and optimize Office documents (Word, PowerPoint, Excel) and PDFs locally.'
      ),
      tools: [
        {
          id: 'extract-images',
          title: t('Ekstrak Gambar', 'Extract Images'),
          description: t(
            'Ekstrak seluruh foto dan gambar dari dokumen PDF, Word (.docx), PowerPoint (.pptx), dan Excel (.xlsx) ke format ZIP.',
            'Extract all original photos and images from PDF, Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) into ZIP.'
          ),
          icon: FileImage,
          tag: 'PDF & Office',
        },
        {
          id: 'compress-office',
          title: t('Kompres Office', 'Compress Office'),
          description: t(
            'Kecilkan ukuran file Word (.docx), PowerPoint (.pptx), dan Excel (.xlsx) dengan kompresi gambar & DEFLATE di RAM.',
            'Shrink Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) files with image compression & DEFLATE in RAM.'
          ),
          icon: FileArchive,
          tag: 'DOCX/PPTX/XLSX',
        },
        {
          id: 'pdf-to-word',
          title: t('PDF ke Word (.docx)', 'PDF to Word (.docx)'),
          description: t(
            'Konversi dokumen PDF menjadi file Microsoft Word (.docx) yang bisa diedit dengan paragraf dan tabel terjaga.',
            'Convert PDF documents into editable Microsoft Word (.docx) files with paragraphs, headings, and tables preserved.'
          ),
          icon: FileEdit,
          tag: t('Konverter', 'Converter'),
        },
        {
          id: 'pdf-to-image',
          title: t('PDF ke Gambar', 'PDF to Images'),
          description: t(
            'Ekspor halaman PDF menjadi gambar raster PNG, JPG, atau WebP beresolusi tinggi.',
            'Export PDF pages into high-resolution PNG, JPG, or WebP raster images.'
          ),
          icon: ImageIcon,
          tag: 'Rasterizer',
        },
        {
          id: 'image-to-pdf',
          title: t('Gambar ke PDF', 'Images to PDF'),
          description: t(
            'Gabungkan banyak file gambar menjadi dokumen PDF rapi dengan margin dan filter scan kustom.',
            'Compile multiple image files into a structured PDF document with custom margins.'
          ),
          icon: Download,
          tag: t('Kompilasi', 'Compilation'),
        },
        {
          id: 'translate',
          title: t('Terjemahkan Dokumen', 'Translate Document'),
          description: t(
            'Terjemahkan dokumen DOCX sambil mempertahankan tata letak halaman, tabel, gambar, dan struktur.',
            'Translate DOCX documents while keeping page setup, tables, images, and document structure.'
          ),
          icon: Languages,
          tag: 'DOCX',
        },
        {
          id: 'scribd',
          title: t('Scribd ke PDF', 'Scribd to PDF'),
          description: t(
            'Unduh dokumen Scribd publik sebagai PDF vektor yang bisa dicari. Dokumen panjang diproses bertahap secara lokal.',
            'Download any public Scribd document as a searchable vector PDF. Short docs render in one pass; long docs are batched and merged locally.'
          ),
          icon: BookOpen,
          tag: t('Adaptif', 'Adaptive'),
        },
      ],
    },
    {
      id: 'web',
      title: t('Aset Web', 'Web Assets'),
      description: t('Buat aset ikon siap pakai untuk website dan PWA.', 'Create ready-to-use icon assets for websites and PWAs.'),
      tools: [
        {
          id: 'favicon',
          title: t('Paket Favicon & Web', 'Favicon & Web Pack'),
          description: t(
            'Buat file .ico multi-ukuran dan paket ikon PWA lengkap beserta tag HTML siap pakai.',
            'Generate multi-size .ico files and complete PWA web icon sets with ready-to-use HTML tags.'
          ),
          icon: Sparkles,
          tag: 'Web Suite',
        },
        {
          id: 'qr-code',
          title: t('Studio QR Code', 'QR Code Studio'),
          description: t(
            'Buat QR code dan pindai langsung dari gambar atau kamera perangkat Anda sepenuhnya secara lokal.',
            'Generate QR codes and decode them from images or your device camera, entirely locally.'
          ),
          icon: QrCode,
          tag: t('Buat & Pindai', 'Generate & Scan'),
        },
      ],
    },
  ];

  const toolCount = toolGroups.reduce((total, group) => total + group.tools.length, 0);

  type AccentTheme = {
    title: string;
    iconBox: string;
    hoverBorder: string;
  };

  const ACCENTS: Record<'pdf' | 'docs' | 'excel' | 'image' | 'web', AccentTheme> = {
    pdf: {
      title: 'text-rose-400 group-hover:text-rose-300',
      iconBox: 'bg-rose-500/10 border-rose-500/25 text-rose-400',
      hoverBorder: 'hover:border-rose-500/40',
    },
    docs: {
      title: 'text-sky-400 group-hover:text-sky-300',
      iconBox: 'bg-sky-500/10 border-sky-500/25 text-sky-400',
      hoverBorder: 'hover:border-sky-500/40',
    },
    excel: {
      title: 'text-emerald-400 group-hover:text-emerald-300',
      iconBox: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400',
      hoverBorder: 'hover:border-emerald-500/40',
    },
    image: {
      title: 'text-violet-400 group-hover:text-violet-300',
      iconBox: 'bg-violet-500/10 border-violet-500/25 text-violet-400',
      hoverBorder: 'hover:border-violet-500/40',
    },
    web: {
      title: 'text-amber-400 group-hover:text-amber-300',
      iconBox: 'bg-amber-500/10 border-amber-500/25 text-amber-400',
      hoverBorder: 'hover:border-amber-500/40',
    },
  };

  const TOOL_ACCENT_KEY: Record<string, keyof typeof ACCENTS> = {
    'pdf-to-word': 'docs',
    translate: 'docs',
    'compress-office': 'excel',
    scanner: 'image',
    'image-to-text': 'image',
    'pas-foto': 'image',
    'png-to-jpg': 'image',
    'compress-image': 'image',
    favicon: 'web',
    'qr-code': 'web',
  };

  const GROUP_TITLE_COLOR: Record<string, string> = {
    pdf: 'text-rose-400',
    image: 'text-violet-400',
    convert: 'text-sky-400',
    web: 'text-amber-400',
  };

  return (
    <div className="space-y-10 pb-12">
      {/* Editorial Headline */}
      <section className="pt-4 pb-2 space-y-3 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2 text-zinc-400 text-xs font-mono">
          <span>{t('RUANG KERJA', 'WORKSPACE')}</span>
          <span>/</span>
          <span>{t('ALAT DOKUMEN & GAMBAR', 'DOCUMENT & IMAGE TOOLS')}</span>
          <span>/</span>
          <a
            href="https://taufiqu.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="text-zinc-300 hover:text-emerald-400 transition"
          >
            {t('OLEH TAUFIQU', 'BY TAUFIQU')}
          </a>
        </div>

        <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white leading-tight">
          {t('Alat praktis untuk dokumen dan gambar.', 'Engineered tools for documents and images.')}
        </h1>

        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-2xl">
          {t(
            'Cepat, lokal, dan privat sejak awal. Semua proses berjalan sepenuhnya di RAM browser Anda tanpa unggah ke server.',
            "Fast, local, and private by design. Operations execute entirely in your browser's RAM without cloud uploads."
          )}
        </p>
      </section>

      {/* Tools grouped by workflow */}
      <section className="space-y-8">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h2 className="text-sm font-medium uppercase tracking-wider text-zinc-400 font-mono">
            {t(`Modul Tersedia (${toolCount})`, `Available Modules (${toolCount})`)}
          </h2>
        </div>

        {toolGroups.map((group) => (
          <div key={group.id} className="space-y-3.5">
            <div>
              <h3 className={`text-base font-semibold ${GROUP_TITLE_COLOR[group.id] || 'text-white'}`}>
                {group.title}
              </h3>
              <p className="mt-0.5 text-sm text-zinc-500">{group.description}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {group.tools.map((tool) => {
                const Icon = tool.icon;
                const accent = ACCENTS[TOOL_ACCENT_KEY[tool.id] || 'pdf'];
                return (
                  <button
                    key={tool.id}
                    onClick={() => onSelectTool(tool.id)}
                    className={`studio-card studio-card-hover p-4 sm:p-5 flex flex-col justify-between text-left cursor-pointer group ${accent.hoverBorder}`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className={`w-8 h-8 rounded-md border flex items-center justify-center ${accent.iconBox}`}>
                          <Icon className="w-4 h-4" />
                        </div>

                        <span className="text-xs font-mono text-zinc-400 px-2 py-0.5 rounded bg-surface-50 border border-border/80">
                          {tool.tag}
                        </span>
                      </div>

                      <h4 className={`text-base font-semibold transition mb-1.5 ${accent.title}`}>
                        {tool.title}
                      </h4>

                      <p className="text-sm text-zinc-400 leading-relaxed">
                        {tool.description}
                      </p>
                    </div>

                    <div className="pt-3 mt-4 border-t border-border/60 flex items-center justify-between text-sm font-medium text-zinc-400 group-hover:text-white transition">
                      <span>{t('Buka modul', 'Open module')}</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
