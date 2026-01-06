const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Function to ensure directories exist
const createDirectory = (dir) => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
};

// Configure storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let folder;
        if (file.mimetype.startsWith('audio/')) {
            folder = 'uploads';
        } else if (file.mimetype === 'application/pdf' || file.mimetype === 'application/msword') {
            folder = 'uploads';
        } else if (file.mimetype.startsWith('image/')) {
            folder = 'uploads';
        } else {
            folder = 'uploads';
        }
        // Create the directory if it doesn't exist
        createDirectory(folder);
        cb(null, folder);
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${file.originalname}`);
    }
});

// Check if a file is selected and validate the file type
const fileFilter = (req, file, cb) => {
    if (!file) {
        return cb(new Error('No file selected'), false); // Custom error if no file is provided
    }
    // Add other file type validations if necessary
    cb(null, true); // Accept the file
};

const upload = multer({
    storage,
    fileFilter, // Add the file filter
});

// Export the upload middleware
module.exports = upload;
