import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { AppError } from '../../lib/errors.js';

const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
const MAX_WIDTH = 1600;

/**
 * POST /admin/uploads (multipart, field "file") → { url, width, height, bytes }
 * Every image is decoded and re-encoded: auto-rotated, resized to at most 1600px, converted to
 * WebP and stripped of metadata (EXIF/GPS). Re-encoding also neutralises files that only pretend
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
    try {
      output = await sharp(req.file.buffer, { limitInputPixels: 50_000_000, animated: false })
        .rotate()
        .resize({ width: MAX_WIDTH, height: MAX_WIDTH, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new AppError(400, 'INVALID_IMAGE', 'That file isn’t a valid image.');
    }

    const now = new Date();
    const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomBytes(9).toString('base64url')}.webp`;
    const url = await storage.put(key, output.data, 'image/webp');
    req.log.info({ userId: req.user.id, url, bytes: output.info.size }, 'Image uploaded');
    res.status(201).json({ data: { url, width: output.info.width, height: output.info.height, bytes: output.info.size } });
  });

  return router;
}
