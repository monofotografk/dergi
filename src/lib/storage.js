export const DEFAULT_DATA = {
  activeIssueId: 'issue-01',
  issues: [
    {
      id: 'issue-01',
      code: '01',
      meta: {
        issueNumber: 'SAYI 01',
        issueDate: 'ARALIK 2026',
        coverTitle: 'MONO ARŞİV',
        graffitiTagline: 'KARANLIK ODA // KONYA',
        manifesto:
          'Gündelik hayatın görünmeyen ayrıntılarını, zanaatı ve ışığın izini süren seçki.',
        coverImage:
          'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1400&q=80',
        musicUrl: '',
        contactCode: '@monofotografk',
      },
      chapter: {
        id: 'ch-01-esnaf',
        code: '01',
        title: 'SEÇKİ',
        subtitle: '',
        photos: [
          {
            id: 'photo-01',
            title: 'ATÖLYE IŞIĞI',
            author: 'MONO Arşivi',
            exif: '35MM • F/2.8',
            story: 'Sabahın ilk saatlerinde atölyeye düşen yatay ışık ve sessizlik.',
            image:
              'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1200&q=80',
          },
          {
            id: 'photo-02',
            title: 'GECE VE SOKAK',
            author: 'MONO Arşivi',
            exif: '50MM • ISO 1600',
            story: 'Yağmur sonrası sokak lambalarının ıslak zemindeki yansıması.',
            image:
              'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
          },
        ],
      },
    },
  ],
};

const STORAGE_KEY = 'mono_dergi_state_v1';

export function loadState() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.issues) || parsed.issues.length === 0) {
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
    return {
      ...JSON.parse(JSON.stringify(DEFAULT_DATA)),
      ...parsed,
      issues: parsed.issues,
    };
  } catch (_) {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
}

export function saveState(nextState) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    return true;
  } catch (_) {
    return false;
  }
}

export function exportStandaloneHtml(state) {
  try {
    const safeState = state || loadState();
    const serialized = JSON.stringify(safeState).replace(/</g, '\\u003c');
    const htmlContent = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MONO Dijital Dergi — Arşiv Dışa Aktarımı</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0a0a0a; color: #f5f5f5; padding: 24px; }
    .container { max-width: 960px; margin: 0 auto; }
    pre { background: #141414; border: 1px solid #262626; padding: 16px; border-radius: 8px; overflow-x: auto; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>MONO Dijital Dergi — Durum Verisi</h1>
    <p>Bu dosya mevcut dergi ve sayı verilerinin yedeğidir.</p>
    <pre id="mono-state"></pre>
  </div>
  <script>
    window.__MONO_STATE__ = ${serialized};
    document.getElementById('mono-state').textContent = JSON.stringify(window.__MONO_STATE__, null, 2);
  </script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mono-dergi-arsiv.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (_) {}
}
