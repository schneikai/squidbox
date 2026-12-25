import { describe, it, expect, vi, beforeEach } from 'vitest';

import { libraryPaths } from '../src/library/libraryPaths';

// What the device holds (file uri → contents; every folder is taken to exist), the file-system calls
// made, and how the download ends.
const disk = new Map<string, string>();
const fs: string[] = [];
const outcome: { download: 'ok' | Error } = { download: 'ok' };

vi.mock('expo-file-system', async () =>
  (await import('./helpers/fakeFileSystem')).fakeFileSystem({
    exists: (uri) => uri.endsWith('/') || disk.has(uri),
    read: (uri) => disk.get(uri)!,
    write: (uri, content) => {
      fs.push(`mark ${uri}`);
      disk.set(uri, content);
    },
    move: (from, to) => {
      fs.push(`move ${from} → ${to}`);
      disk.set(to, disk.get(from)!);
      disk.delete(from);
    },
    delete: (uri) => {
      fs.push(`delete ${uri}`);
      for (const key of disk.keys()) if (key === uri || (uri.endsWith('/') && key.startsWith(uri))) disk.delete(key);
    },
  }),
);
vi.mock('../src/utils/cloud-api/assets/downloadAssetFileAsync', () => ({
  default: async (
    { filename }: { filename: string },
    _url: string,
    directory: string,
    _options: unknown,
    onDownloaded: (uri: string) => unknown,
  ) => {
    if (outcome.download !== 'ok') throw outcome.download;
    fs.push(`download ${directory}${filename}`);
    disk.set(`${directory}${filename}`, 'bytes');
    return onDownloaded(`${directory}${filename}`);
  },
}));

const { default: fetchAssetFileAsync } = await import('../src/utils/assets/files/fetchAssetFileAsync');

const library = libraryPaths('abc');
const FOLDER = 'file:///caches/downloads/abc/a.jpg/';
const MARK = `${FOLDER}last-used`;
const options = () => ({ library, onProgress: () => {}, signal: new AbortController().signal });
const fetchRemote = (filename = 'a.jpg') =>
  fetchAssetFileAsync({ filename, isFileSynced: true }, { uri: 'https://s3/a.jpg', isRemote: true }, options());

describe('fetchAssetFileAsync', () => {
  beforeEach(() => {
    disk.clear();
    fs.length = 0;
    outcome.download = 'ok';
  });

  it("downloads into the asset's folder through partial/, keeps the file and marks it used", async () => {
    await expect(fetchRemote()).resolves.toBe(`${FOLDER}a.jpg`);
    expect(fs).toEqual([
      `download ${FOLDER}partial/a.jpg`,
      `move ${FOLDER}partial/a.jpg → ${FOLDER}a.jpg`,
      `delete ${FOLDER}partial/`,
      `mark ${MARK}`,
    ]);
  });

  it('a failed or cancelled download deletes the folder, keeps the error and leaves nothing to reuse', async () => {
    outcome.download = Object.assign(new Error('cancelled'), { name: 'AbortError' });
    await expect(fetchRemote()).rejects.toMatchObject({ name: 'AbortError' });
    expect(fs).toEqual([`delete ${FOLDER}`]);
    expect(disk.size).toBe(0);
  });

  it('a local source resolves its own uri without downloading', async () => {
    const uri = 'file:///documents/libraries/abc/files/a.jpg';
    const source = { uri, isRemote: false };
    await expect(fetchAssetFileAsync({ filename: 'a.jpg', isFileSynced: true }, source, options())).resolves.toBe(uri);
    expect(fs).toEqual([]);
  });

  it("a filename that isn't a plain file name downloads and deletes nothing outside its folder", async () => {
    await expect(fetchRemote('..')).rejects.toThrow('Not a file name');
    expect(fs.filter((call) => call.startsWith('download') || call.startsWith('delete'))).toEqual([]);
  });
});
