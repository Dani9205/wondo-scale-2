const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const apiResponse = require('../utils/responseHandler');

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads')); // Save files in 'uploads' folder
  },
  filename: (req, file, cb) => {
    const randomName = crypto.randomBytes(16).toString('hex'); // Generate random filename
    const extension = path.extname(file.originalname); // Get file extension
    cb(null, `${randomName}${extension}`); // Combine random name and extension
  },
});

// Filter for specific image formats
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png/;
  const isValidType = allowedTypes.test(path.extname(file.originalname).toLowerCase());

  if (isValidType) {
    cb(null, true); // Accept valid files
  } else {
    cb(new Error('Only JPEG, JPG, and PNG images are allowed!'), false); // Reject invalid files
  }
};

const upload = multer({ storage: storage, fileFilter: fileFilter });

// Controller to handle multiple image uploads
const uploadImages = (req, res) => {
  if (!req.files || req.files.length === 0) {
    return apiResponse(res, false, 'No files uploaded.', null, 400); // Handle missing files
  }

  // Transform the response to return only the required fields
  const filteredFiles = req.files.map(file => ({
    filename: file.filename,
    size: file.size,
    path: file.path,
    mimetype: file.mimetype,
  }));

  apiResponse(res, true, 'Images uploaded successfully!', filteredFiles); // Respond with filtered data
};

module.exports = {
  upload,
  uploadImages,
};
