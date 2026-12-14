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

export default DEFAULT_DATA;
