type ChatMessage = {
  role: 'user' | 'model';
  text: string;
};

type AssistantRequest = {
  messages?: unknown;
  currentTool?: unknown;
  lang?: unknown;
};

type RequestLike = { method?: string; body?: AssistantRequest };
type ResponseLike = {
  status: (code: number) => ResponseLike;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
};

type ToolDef = {
  id: string;
  name: string;
  description: string;
  keywords: string[];
};

const TIMEOUT_MS = 15_000;

const DOCUCRAFT_TOOLS: ToolDef[] = [
  {
    id: 'overview',
    name: 'Overview / Home',
    description: 'Main dashboard listing all DocuCraft tools.',
    keywords: ['home', 'beranda', 'utama', 'overview', 'menu', 'daftar fitur', 'semua tool'],
  },
  {
    id: 'scanner',
    name: 'CamScanner Web',
    description: 'Scan document photos with perspective correction and compile into clean PDF.',
    keywords: ['scan', 'scanner', 'camscanner', 'foto dokumen', 'potret dokumen', 'perspective'],
  },
  {
    id: 'organizer',
    name: 'PDF Organizer & Splitter',
    description: 'Reorder, rotate, duplicate, insert, extract, or split PDF pages.',
    keywords: ['split', 'pisah', 'atur halaman', 'organizer', 'rotate', 'putar', 'hapus halaman', 'extract page', 'pecah pdf'],
  },
  {
    id: 'merge',
    name: 'Merge PDF',
    description: 'Combine multiple PDF files into one PDF document.',
    keywords: ['merge', 'gabung', 'gabungin', 'satukan', 'combine', 'jadikan satu'],
  },
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    description: 'Reduce PDF file size while keeping readable quality.',
    keywords: ['kompres pdf', 'compress pdf', 'kecilin pdf', 'perkecil pdf', 'ukuran pdf', 'kegedean'],
  },
  {
    id: 'page-number',
    name: 'Page Number PDF',
    description: 'Add customizable page numbers to a PDF document.',
    keywords: ['nomor halaman', 'page number', 'halaman pdf', 'penomoran'],
  },
  {
    id: 'grayscale',
    name: 'Grayscale PDF',
    description: 'Convert colored PDF pages into black & white / grayscale.',
    keywords: ['grayscale', 'hitam putih', 'black and white', 'abu-abu'],
  },
  {
    id: 'watermark',
    name: 'Watermark PDF',
    description: 'Add text or image watermarks onto PDF pages.',
    keywords: ['watermark', 'cap', 'tanda air'],
  },
  {
    id: 'pas-foto',
    name: 'Pas Foto Studio',
    description: 'Create ID / passport photos (2x3, 3x4, 4x6) with custom background color.',
    keywords: ['pas foto', 'pasfoto', 'foto ktp', 'foto ijazah', '3x4', '4x6', '2x3', 'background merah', 'background biru'],
  },
  {
    id: 'png-to-jpg',
    name: 'PNG to JPG / Image Converter',
    description: 'Convert images between PNG, JPG, and WebP formats.',
    keywords: ['png to jpg', 'jpg to png', 'convert gambar', 'ubah format gambar', 'webp'],
  },
  {
    id: 'pdf-to-image',
    name: 'PDF to Image',
    description: 'Convert PDF pages into PNG or JPG images.',
    keywords: ['pdf to image', 'pdf ke gambar', 'pdf ke jpg', 'pdf ke png', 'ubah pdf jadi gambar'],
  },
  {
    id: 'image-to-pdf',
    name: 'Image to PDF',
    description: 'Convert one or more images (JPG/PNG) into a PDF document.',
    keywords: ['image to pdf', 'gambar ke pdf', 'foto ke pdf', 'jpg ke pdf', 'png ke pdf', 'buat pdf dari gambar'],
  },
  {
    id: 'compress-image',
    name: 'Compress Image',
    description: 'Reduce image file size (JPG/PNG/WebP) locally.',
    keywords: ['kompres gambar', 'compress image', 'kecilin foto', 'kecilin gambar', 'ukuran gambar'],
  },
  {
    id: 'favicon',
    name: 'Favicon Generator',
    description: 'Generate website favicons and app icons from an image.',
    keywords: ['favicon', 'icon web', 'ico'],
  },
  {
    id: 'qr-code',
    name: 'QR Code Generator',
    description: 'Generate custom QR codes for URLs, text, or Wi-Fi.',
    keywords: ['qr', 'qr code', 'barcode', 'kode qr'],
  },
  {
    id: 'translate',
    name: 'Translate Document',
    description: 'Translate PDF or document text between languages.',
    keywords: ['translate', 'terjemah', 'terjemahin', 'artikan', 'bahasa inggris'],
  },
  {
    id: 'scribd',
    name: 'Scribd Viewer / Renderer',
    description: 'Inspect and render Scribd documents.',
    keywords: ['scribd'],
  },
  {
    id: 'pdf-to-word',
    name: 'PDF to Word',
    description: 'Convert PDF documents into editable Word (.docx) files.',
    keywords: ['pdf to word', 'pdf ke word', 'docx', 'ubah pdf ke word'],
  },
  {
    id: 'compress-office',
    name: 'Compress Office (DOCX/PPTX/XLSX)',
    description: 'Compress Word, PowerPoint, or Excel files by optimizing embedded media.',
    keywords: ['kompres word', 'kompres ppt', 'kompres excel', 'compress office', 'docx', 'pptx', 'xlsx'],
  },
  {
    id: 'pdf-signer',
    name: 'PDF Signer & E-Materai',
    description: 'Add digital signatures, E-Materai, or stamps to PDF documents.',
    keywords: ['tanda tangan', 'ttd', 'sign', 'signer', 'materai', 'e-materai', 'stempel'],
  },
  {
    id: 'pdf-redact',
    name: 'PDF Redact',
    description: 'Permanently blackout/redact sensitive information in PDF files.',
    keywords: ['redact', 'sensor', 'hitamkan', 'tutupi data', 'privasi pdf'],
  },
  {
    id: 'extract-images',
    name: 'Extract Images from PDF',
    description: 'Extract embedded images out of a PDF document.',
    keywords: ['extract image', 'ekstrak gambar', 'ambil gambar dari pdf'],
  },
  {
    id: 'image-to-text',
    name: 'Image to Text (OCR)',
    description: 'Extract text from images using local OCR.',
    keywords: ['ocr', 'image to text', 'gambar ke teks', 'ambil teks', 'baca teks dari gambar'],
  },
];

const TOOL_MAP = new Map(DOCUCRAFT_TOOLS.map((tool) => [tool.id, tool]));

function matchLocalIntent(query: string, lang: 'id' | 'en'): { reply: string; navigateTo?: string } {
  const normalized = query.toLowerCase().trim();

  let bestTool: ToolDef | null = null;
  let bestScore = 0;

  for (const tool of DOCUCRAFT_TOOLS) {
    let score = 0;
    for (const kw of tool.keywords) {
      if (normalized.includes(kw)) {
        // Prefer more specific multi-word matches over single words
        score += kw.includes(' ') ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTool = tool;
    }
  }

  if (bestTool && bestScore > 0) {
    return {
      navigateTo: bestTool.id,
      reply:
        lang === 'en'
          ? `Got it! Opening **${bestTool.name}** for you now.`
          : `Siap! Langsung gw bukain halaman **${bestTool.name}** ya.`,
    };
  }

  return {
    reply:
      lang === 'en'
        ? 'Hi! Tell me what you want to do with your document or image (e.g. "compress PDF", "merge PDF", "sign PDF", or "pas foto") and I will take you right there.'
        : 'Halo! Kasih tau aja mau ngapain sama dokumen atau gambar lo (misal: "kompres PDF", "gabung PDF", "tanda tangan PDF", atau "pas foto"), nanti langsung gw arahin ke halamannya.',
  };
}

function buildSystemInstruction(currentTool: string, lang: 'id' | 'en'): string {
  const catalog = DOCUCRAFT_TOOLS.map((t) => `- "${t.id}": ${t.name} — ${t.description}`).join('\n');
  const preferredLang = lang === 'en' ? 'English' : 'Indonesian (casual, friendly, concise)';

  return [
    'You are DocuCraft Assistant, a helpful, friendly, and concise assistant embedded in DocuCraft Studio (a privacy-first browser-based document & image tools web app).',
    `Respond in ${preferredLang} unless the user clearly writes in another language.`,
    `The user is currently viewing tool: "${currentTool}".`,
    'Available tools in DocuCraft:',
    catalog,
    '',
    'Rules:',
    '1. Whenever the user expresses intent to perform a task or open a specific tool (e.g. "saya mau kompres PDF", "mau gabungin file", "buat pas foto", "tanda tangan dokumen"), you MUST call the `navigate_to_tool` function with the matching `tool_id` AND give a short, friendly confirmation message.',
    '2. If the user is only asking a general question or chatting without wanting to open a tool, reply concisely without calling `navigate_to_tool`.',
    '3. Remind users when relevant that DocuCraft processes files locally in browser memory for privacy.',
    '4. Never invent tool IDs outside the provided list.',
  ].join('\n');
}

async function callGemini(
  messages: ChatMessage[],
  currentTool: string,
  lang: 'id' | 'en',
): Promise<{ reply: string; navigateTo?: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = messages.slice(-10).map((m) => ({
    role: m.role === 'model' ? 'model' : 'user',
    parts: [{ text: m.text }],
  }));

  const payload = {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction(currentTool, lang) }],
    },
    contents,
    tools: [
      {
        functionDeclarations: [
          {
            name: 'navigate_to_tool',
            description: 'Navigate the DocuCraft web app directly to the requested tool page.',
            parameters: {
              type: 'OBJECT',
              properties: {
                tool_id: {
                  type: 'STRING',
                  enum: DOCUCRAFT_TOOLS.map((t) => t.id),
                  description: 'The exact ID of the DocuCraft tool to open.',
                },
                reason: {
                  type: 'STRING',
                  description: 'Short reason why this tool matches the user request.',
                },
              },
              required: ['tool_id'],
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 300,
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(`Gemini API error ${response.status}: ${JSON.stringify(data)}`);
    }

    const parts: any[] = data?.candidates?.[0]?.content?.parts || [];
    let textReply = '';
    let navigateTo: string | undefined;

    for (const part of parts) {
      if (typeof part?.text === 'string' && part.text.trim()) {
        textReply += (textReply ? '\n' : '') + part.text.trim();
      }
      if (part?.functionCall?.name === 'navigate_to_tool') {
        const candidateId = part.functionCall.args?.tool_id;
        if (typeof candidateId === 'string' && TOOL_MAP.has(candidateId)) {
          navigateTo = candidateId;
        }
      }
    }

    if (navigateTo && !textReply) {
      const toolName = TOOL_MAP.get(navigateTo)?.name || navigateTo;
      textReply =
        lang === 'en'
          ? `Sure! Opening **${toolName}** for you.`
          : `Siap, gw bukain halaman **${toolName}** ya!`;
    }

    if (!textReply) {
      textReply =
        lang === 'en'
          ? 'How can I help you with your documents today?'
          : 'Ada yang bisa gw bantu buat dokumen lo hari ini?';
    }

    return { reply: textReply, navigateTo };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req: RequestLike, res: ResponseLike) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body || {};
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const messages: ChatMessage[] = rawMessages
    .filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        (m.role === 'user' || m.role === 'model') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0,
    )
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, 1000) }));

  if (messages.length === 0) {
    return res.status(400).json({ error: 'messages must contain at least one valid message' });
  }

  const currentTool = typeof body.currentTool === 'string' ? body.currentTool : 'overview';
  const lang: 'id' | 'en' = body.lang === 'en' ? 'en' : 'id';
  const latestUserText = [...messages].reverse().find((m) => m.role === 'user')?.text || '';

  try {
    const result = await callGemini(messages, currentTool, lang);
    return res.status(200).json({ ...result, source: 'gemini' });
  } catch (err) {
    console.warn('Gemini assistant fallback triggered:', err instanceof Error ? err.message : err);
    const fallback = matchLocalIntent(latestUserText, lang);
    return res.status(200).json({ ...fallback, source: 'fallback' });
  }
}
