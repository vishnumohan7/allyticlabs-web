import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';

/**
 * File storage for uploaded images. The app only depends on this interface:
 *   put(key, buffer, contentType) → public URL      remove(url) → void
 * so a cloud driver (S3, R2, Cloudinary…) can replace the local one at deploy time.
 */
export function createLocalStorage({ dir, publicPath = '/uploads' }) {
  const pathFor = (key) => {
    const full = normalize(join(dir, key));
    if (!full.startsWith(normalize(dir) + sep)) throw new Error(`Invalid storage key: ${key}`);
    return full;
  };

  return {
    driver: 'local',
    dir,
    publicPath,
    async put(key, buffer) {
      const file = pathFor(key);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, buffer, { flag: 'wx' }); // never overwrite
      return `${publicPath}/${key}`;
    },
    async remove(url) {
      if (!url?.startsWith(`${publicPath}/`)) return;
      await unlink(pathFor(url.slice(publicPath.length + 1))).catch((err) => {
        if (err.code !== 'ENOENT') throw err;
      });
    },
  };
}
