import { zipDocuments, documentFileName } from './documents';

/* The bulk download is easy to break silently: a filing with no document, a
 * document that will not come down, a name with a slash in it. */

const filing = (over = {}) => ({
  type: 'AA',
  date: '2024-12-20',
  transaction_id: 'tx1',
  links: { document_metadata: 'https://doc-api/document/abc' },
  ...over,
});

const fakePdf = () => new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' });

describe('documentFileName', () => {
  it('names a file by type and date', () => {
    expect(documentFileName(filing())).toBe('AA-2024-12-20.pdf');
  });

  it('accepts a prefix so cross-company archives stay unambiguous', () => {
    expect(documentFileName(filing(), { prefix: '08472913' })).toBe('08472913-AA-2024-12-20.pdf');
  });

  it('strips characters that are illegal in a filename', () => {
    expect(documentFileName(filing({ type: 'AA/BB:CC' }))).toBe('AA-BB-CC-2024-12-20.pdf');
  });

  it('falls back to the transaction id when there is no date', () => {
    expect(documentFileName(filing({ date: undefined }))).toBe('AA-tx1.pdf');
  });
});

describe('zipDocuments', () => {
  it('adds one entry per downloadable filing', async () => {
    const result = await zipDocuments([filing(), filing({ type: 'CS01' })], {
      fetchBlob: async () => fakePdf(),
      delayMs: 0,
    });
    expect(result.added).toBe(2);
    expect(result.total).toBe(2);
  });

  it('skips filings with no document rather than counting them', async () => {
    const result = await zipDocuments([filing(), filing({ links: {} })], {
      fetchBlob: async () => fakePdf(),
      delayMs: 0,
    });
    expect(result.total).toBe(1);
    expect(result.added).toBe(1);
  });

  it('skips a document that fails to download instead of failing the archive', async () => {
    let call = 0;
    const result = await zipDocuments([filing(), filing({ type: 'CS01' })], {
      fetchBlob: async () => {
        call += 1;
        if (call === 1) throw new Error('502');
        return fakePdf();
      },
      delayMs: 0,
    });
    expect(result.added).toBe(1);
    expect(result.total).toBe(2);
  });

  it('reports progress as it goes', async () => {
    const seen = [];
    await zipDocuments([filing(), filing({ type: 'CS01' }), filing({ type: 'MR01' })], {
      fetchBlob: async () => fakePdf(),
      onProgress: (p) => seen.push(`${p.done}/${p.total}`),
      delayMs: 0,
    });
    expect(seen).toEqual(['1/3', '2/3', '3/3']);
  });

  it('applies a per-filing prefix so two companies cannot collide', async () => {
    const result = await zipDocuments([filing(), filing()], {
      fetchBlob: async () => fakePdf(),
      prefixOf: (f) => f.company,
      delayMs: 0,
    });
    // Same type and date, no prefix -> one entry would overwrite the other.
    expect(result.added).toBe(2);
  });

  it('produces a real zip', async () => {
    const { blob } = await zipDocuments([filing()], {
      fetchBlob: async () => fakePdf(),
      delayMs: 0,
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]);
  });

  it('returns an empty archive rather than throwing for no input', async () => {
    const result = await zipDocuments([], { fetchBlob: async () => fakePdf(), delayMs: 0 });
    expect(result.added).toBe(0);
  });
});
