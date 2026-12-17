import multer from 'multer';

// Use memory storage to process uploads directly from the buffer
const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

/**
 * Validates file buffer magic bytes against supported binary signatures:
 * PDF (%PDF), JPEG (FFD8FF), PNG (89504E47), WebP (RIFF....WEBP), GIF (GIF8).
 * When file.mimetype is present, enforces that the magic bytes match the declared MIME type.
 */
export const validateFileSignature = (file) => {
  const buffer = Buffer.isBuffer(file) ? file : file?.buffer;
  const mimetype = Buffer.isBuffer(file) ? null : file?.mimetype;

  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length < 4) {
    return false;
  }

  const isPdf =
    buffer.length >= 4 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46; // %PDF

  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff; // FFD8FF

  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47; // 89504E47

  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'; // RIFF....WEBP

  const isGif =
    buffer.length >= 4 &&
    buffer.subarray(0, 4).toString('ascii') === 'GIF8'; // GIF87a / GIF89a

  if (mimetype) {
    switch (mimetype) {
      case 'application/pdf':
        return isPdf;
      case 'image/jpeg':
      case 'image/jpg':
        return isJpeg;
      case 'image/png':
        return isPng;
      case 'image/webp':
        return isWebp;
      case 'image/gif':
        return isGif;
      default:
        return false;
    }
  }

  return isPdf || isJpeg || isPng || isWebp || isGif;
};

// Accept both PDFs (resume) and images (profile picture / chat attachments)
const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(null, true);
  }
  const err = new Error(
    'Only PDF and image files (JPEG, PNG, WebP, GIF) are allowed!'
  );
  err.statusCode = 400;
  return cb(err, false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per file
    files: 2, // Max 2 files per request
  },
});

export default upload;
