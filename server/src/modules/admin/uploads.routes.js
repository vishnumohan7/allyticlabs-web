import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { AppError } from '../../lib/errors.js';

const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
const MAX_WIDTH = 1600;
// Smaller copies for responsive `srcset`s. The website recognises the `-1600.webp` suffix and
// derives these names from it, so the naming here and in client/src/lib/images.js must match.
const VARIANT_WIDTHS = [960, 480];

/**
 * POST /admin/uploads (multipart, field "file") → { url, width, height, bytes }
 * Every image is decoded and re-encoded: auto-rotated, resized to at most 1600px, converted to
 * WebP and stripped of metadata (EXIF/GPS). 960px and 480px copies are saved next to it
 * (`<id>-1600.webp`, `<id>-960.webp`, `<id>-480.webp`) for responsive images. Re-encoding also neutralises files that only pretend
 * to be images. The original file name is never used on disk.
 */
export function uploadsRouter({ storage }, { maxBytes }) {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 0 },
    fileFilter: (_req, file, cb) =>
      ACCEPTED.has(file.mimetype) ? cb(null, true) : cb(new AppError(415, 'UNSUPPORTED_TYPE', 'Please upload a JPG, PNG, WebP, AVIF or GIF image.')),
  }).single('file');

  const receive = (req, res) =>
    new Promise((resolve, reject) =>
      upload(req, res, (err) => {
        if (!err) return resolve();
        if (err instanceof AppError) return reject(err);
        if (err.code === 'LIMIT_FILE_SIZE') return reject(new AppError(413, 'PAYLOAD_TOO_LARGE', `Image is too large (max ${Math.round(maxBytes / 1048576)} MB).`));
        return reject(new AppError(400, 'BAD_UPLOAD', 'The upload could not be read. Please try again.'));
      }),
    );

  router.post('/', async (req, res) => {
    await receive(req, res);
    if (!req.file) throw new AppError(400, 'BAD_UPLOAD', 'Choose an image to upload.');

    let output;
    let variants;
    try {
      const image = sharp(req.file.buffer, { limitInputPixels: 50_000_000, animated: false }).rotate();
      const encode = (width) =>
        image
          .clone()
          .resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer({ resolveWithObject: true });
      [output, ...variants] = await Promise.all([encode(MAX_WIDTH), ...VARIANT_WIDTHS.map(encode)]);
    } catch {
      throw new AppError(400, 'INVALID_IMAGE', 'That file isn’t a valid image.');
    }

    const now = new Date();
    const base = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomBytes(9).toString('base64url')}`;
    // Smaller copies first: once the main URL exists, its srcset files exist too.
    await Promise.all(VARIANT_WIDTHS.map((w, i) => storage.put(`${base}-${w}.webp`, variants[i].data, 'image/webp')));
    const url = await storage.put(`${base}-${MAX_WIDTH}.webp`, output.data, 'image/webp');
    req.log.info({ userId: req.user.id, url, bytes: output.info.size }, 'Image uploaded');
    res.status(201).json({ data: { url, width: output.info.width, height: output.info.height, bytes: output.info.size } });
  });

  return router;
}
