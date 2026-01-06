const multer = require('multer');
const path = require('path');

// Set up Multer with dynamic file naming and flexible file types
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/'); // Save all files in the 'uploads' folder
    },
    filename: (req, file, cb) => {
        const timestamp = Date.now();
        const randomNum = Math.floor(Math.random() * 1E9); // Generate random number
        const filename = `${timestamp}-${randomNum}${path.extname(file.originalname)}`; // Create custom filename
        cb(null, filename); // Save the file with a custom name
    }
});

// File filter to allow images, videos, audio, documents, and voice recordings
const allowedFileTypes = /jpeg|jpg|png|gif|mp4|avi|mkv|mp3|3gp|wav|pdf|docx|txt|audio\/mpeg/;

const upload = multer({
    storage,
    limits: { fileSize: 1024 * 1024 * 50 }, // 50MB limit
    fileFilter: (req, file, cb) => {
        const extname = allowedFileTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedFileTypes.test(file.mimetype);

        if (extname && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Only specific file types are allowed!'));
        }
    }
});

// Upload handler for single file
const uploadDp = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: 'File is required.',
            data: null
        });
    }

    try {
        return res.status(200).json({
            success: true,
            message: 'File uploaded successfully.',
            data: { path: req.file.filename }
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'An error occurred while uploading the file.',
            data: null
        });
    }
};

// Upload handler for multiple files
const uploadMultipleFiles = (req, res) => {
    // Process req.files which is an array of files uploaded
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded.',
        data: null
      });
    }
    
    // Extract filenames and join them with commas
    const filenames = req.files.map(file => file.filename).join(', ');

    // Send response with comma-separated filenames
    res.status(200).json({
      success: true,
      message: 'Files uploaded successfully.',
      data: filenames
    });
};

module.exports = {
    uploadDp,
    upload,
    uploadMultipleFiles
};





// old working
// const multer = require('multer');
// const path = require('path');

// // Set up Multer with dynamic file naming and flexible file types
// const storage = multer.diskStorage({
//     destination: (req, file, cb) => {
//         cb(null, 'uploads/'); // Save all files in the 'uploads' folder
//     },
//     filename: (req, file, cb) => {
//         const timestamp = Date.now();
//         const randomNum = Math.floor(Math.random() * 1E9); // Generate random number
//         const filename = `${timestamp}-${randomNum}${path.extname(file.originalname)}`; // Create custom filename
//         cb(null, filename); // Save the file with a custom name
//     }
// });

// // File filter to allow images, videos, audio, documents, and voice recordings
// const allowedFileTypes = /jpeg|jpg|png|gif|mp4|avi|mkv|mp3|3gp|wav|pdf|docx|txt|audio\/mpeg/;

// const upload = multer({
//     storage,
//     limits: { fileSize: 1024 * 1024 * 50 }, // 50MB limit
//     fileFilter: (req, file, cb) => {
//         const extname = allowedFileTypes.test(path.extname(file.originalname).toLowerCase());
//         const mimetype = allowedFileTypes.test(file.mimetype);

//         if (extname && mimetype) {
//             cb(null, true);
//         } else {
//             cb(new Error('Only specific file types are allowed!'));
//         }
//     }
// });

// // Upload handler for all files
// const uploadDp = async (req, res) => {
//     if (!req.file) {
//         return res.status(400).json({
//             success: false,
//             message: 'File is required.',
//             data: null
//         });
//     }

//     try {
//         return res.status(200).json({
//             success: true,
//             message: 'File uploaded successfully.',
//             data: { path: req.file.filename }
//         });
//     } catch (err) {
//         return res.status(500).json({
//             success: false,
//             message: 'An error occurred while uploading the file.',
//             data: null
//         });
//     }
// };

// // fileController.js
// const uploadMultipleFiles = (req, res) => {
//     // Process req.files which is an array of files uploaded
//     if (!req.files || req.files.length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: 'No files uploaded.',
//         data: null
//       });
//     }
    
//     // Implement your logic here (e.g., save file details to the database)
//     res.status(200).json({
//       success: true,
//       message: 'Files uploaded successfully.',
//       data: req.files
//     });
//   };

// module.exports = {
//     uploadDp,
//     upload,
//     uploadMultipleFiles
// };
