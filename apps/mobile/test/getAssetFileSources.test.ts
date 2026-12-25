import { describe, it, expect, vi, beforeEach } from 'vitest';

import { libraryPaths } from '../src/library/libraryPaths';

// What the device holds (file uri → contents), the marks written and the URL requests made.
const disk = new Map<string, string>();
const marks: string[] = [];
const requests: { keys: string[]; expiresIn?: number }[] = [];
const response = { omit: null as string | null };

vi.mock('expo-file-system', async () =>
  (await import('./helpers/fakeFileSystem')).fakeFileSystem({
    exists: (uri) => uri.endsWith('/') || disk.has(uri),
    read: (uri) => disk.get(uri)!,
    write: (uri, content) => {
      marks.push(uri);
      disk.set(uri, content);
    },
  }),
);
vi.mock('../src/utils/cloud-api/assets/getAssetFileDownloadUrlsAsync', () => ({
  default: async (keys: string[], { expiresIn }: { expiresIn?: number } = {}) => {
    requests.push({ keys, expiresIn });
    return keys.filter((key) => key !== response.omit).map((key) => [key, `https://s3/${key}`]);
  },
}));

const { default: getAssetFileSourcesAsync } = await import('../src/utils/assets/files/getAssetFileSourcesAsync');
const { default: getAssetFileStatusAsync } = await import('../src/utils/assets/files/getAssetFileStatusAsync');

const library = libraryPaths('abc');
const HOUR = 60 * 60 * 1000;
const asset = (filename: string) => ({ filename, isFileSynced: true });
const folder = (filename: string) => `file:///caches/downloads/abc/${filename}/`;
// What the status finds of each file, then where to read it.
async function sources(filenames: string[], isAuthenticated = true) {
  const files = await Promise.all(
    filenames.map(async (filename) => ({
      asset: asset(filename),
      found: await getAssetFileStatusAsync(asset(filename), { isAuthenticated, library }),
    })),
  );
  return getAssetFileSourcesAsync(files, library, { expiresIn: 86400 });
}

// A whole download of `filename`, last used `ago` ms ago.
function keptDownload(filename: string, ago: number) {
  disk.set(`${folder(filename)}${filename}`, 'bytes');
  disk.set(`${folder(filename)}last-used`, String(Date.now() - ago));
}

describe('getAssetFileStatusAsync → getAssetFileSourcesAsync', () => {
  beforeEach(() => {
    disk.clear();
    marks.length = 0;
    requests.length = 0;
    response.omit = null;
  });

  it('a whole download used within a day is used again, marked used, and no URL is asked for', async () => {
    keptDownload('a.jpg', 23 * HOUR);
    expect(await sources(['a.jpg'])).toEqual([{ uri: `${folder('a.jpg')}a.jpg`, isRemote: false }]);
    expect(requests).toEqual([]);
    expect(marks).toEqual([`${folder('a.jpg')}last-used`]);
  });

  it('the original on the device comes first', async () => {
    keptDownload('a.jpg', HOUR);
    disk.set('file:///documents/libraries/abc/files/a.jpg', 'original');
    expect(await sources(['a.jpg'])).toEqual([{ uri: 'file:///documents/libraries/abc/files/a.jpg', isRemote: false }]);
  });

  it('a kept download is still used signed out', async () => {
    keptDownload('a.jpg', HOUR);
    expect((await sources(['a.jpg'], false))[0].uri).toBe(`${folder('a.jpg')}a.jpg`);
  });

  it('an incomplete download (still in partial/, no mark), or one last used over a day ago, is remote again', async () => {
    disk.set(`${folder('a.jpg')}partial/a.jpg`, 'by');
    keptDownload('b.jpg', 25 * HOUR);
    expect(await sources(['a.jpg', 'b.jpg'])).toEqual([
      { uri: 'https://s3/a.jpg', isRemote: true },
      { uri: 'https://s3/b.jpg', isRemote: true },
    ]);
  });

  it("every remote asset's URL comes from one request, with the expiresIn given, in the assets' order", async () => {
    keptDownload('b.jpg', HOUR);
    const found = await sources(['a.jpg', 'b.jpg', 'c.jpg']);
    expect(requests).toEqual([{ keys: ['a.jpg', 'c.jpg'], expiresIn: 86400 }]);
    expect(found.map(({ uri }) => uri)).toEqual(['https://s3/a.jpg', `${folder('b.jpg')}b.jpg`, 'https://s3/c.jpg']);
  });

  it('a key the response lacks throws', async () => {
    response.omit = 'b.jpg';
    await expect(sources(['a.jpg', 'b.jpg'])).rejects.toThrow('No download URL for b.jpg');
  });

  it("says why a file that isn't on the device can't be had", async () => {
    expect(await sources(['a.jpg'], false)).toEqual([{ status: 'signedOut' }]);
  });
});
