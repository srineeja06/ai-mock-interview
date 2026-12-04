import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(), // keep the file in memory, never write it to disk
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF resumes are supported"));
  },
});

// Wrapper so upload errors come back as clean JSON messages
export const uploadResume = (req, res, next) => {
  upload.single("resume")(req, res, (err) => {
    if (err) {
      const message =
        err.code === "LIMIT_FILE_SIZE" ? "Resume must be under 5 MB" : err.message;
      return res.status(400).json({ message });
    }
    next();
  });
};