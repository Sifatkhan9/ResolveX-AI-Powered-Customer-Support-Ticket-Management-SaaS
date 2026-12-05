import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import HttpError from "../utils/httpError.js";

export const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_FILES_PER_MESSAGE = 3;

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10);
    cb(null, `${crypto.randomBytes(16).toString("hex")}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_MESSAGE,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new HttpError(400, `Unsupported file type: ${file.mimetype}`));
    }
    cb(null, true);
  },
});

// Middleware that supports both JSON and multipart/form-data requests cleanly.
export function handleMessageUploads(req, res, next) {
  if (!req.is("multipart/form-data")) return next();

  upload.array("files", MAX_FILES_PER_MESSAGE)(req, res, (err) => {
    if (!err) return next();
    if (err instanceof HttpError) return next(err);
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new HttpError(400, "Each file must be 5 MB or smaller"));
      }
      if (err.code === "LIMIT_FILE_COUNT") {
        return next(new HttpError(400, `You can attach up to ${MAX_FILES_PER_MESSAGE} files per message`));
      }
      return next(new HttpError(400, err.message));
    }
    next(err);
  });
}
