const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure the uploads directory exists
const uploadDir = path.join(__dirname, '../uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure Multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir); // Set the destination folder for uploads
  },
  filename: (req, file, cb) => {
    // Create a unique filename using original name, timestamp, and random number
    const originalName = path.parse(file.originalname).name; // Get the original file name without extension
    const extname = path.extname(file.originalname); // Get the file extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9); // Generate a unique suffix
    const uniqueName = `${originalName}-${uniqueSuffix}${extname}`; // Create the unique filename
    
    cb(null, uniqueName); // Save the file with the unique name
  },
});

// Multer upload configuration
const upload = multer({
  storage: storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB file size limit
  fileFilter: (req, file, cb) => {
    const fileTypes = /jpeg|jpg|png|gif/; // Allowed image file types
    const extname = fileTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = fileTypes.test(file.mimetype);

    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Only images (jpeg, jpg, png, gif) are allowed.'));
    }
  },
}).single('dp'); // Expecting a single file with field name 'dp'

// Middleware function to handle file uploads
const uploadImage = (req, res, next) => {
  upload(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Image is required.' });
    }
    next();
  });
};

module.exports = {
  uploadImage,
};
