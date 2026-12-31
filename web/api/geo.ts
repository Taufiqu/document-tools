type RequestLike = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
};

type ResponseLike = {
  status: (code: number) => ResponseLike;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
};

export default function handler(req: RequestLike, res: ResponseLike) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawHeader = req.headers?.['x-vercel-ip-country'] ?? req.headers?.['X-Vercel-Ip-Country'];
  const countryValue = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  const country =
    typeof countryValue === 'string' && /^[a-zA-Z]{2}$/.test(countryValue.trim())
      ? countryValue.trim().toUpperCase()
      : null;

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ country });
}
