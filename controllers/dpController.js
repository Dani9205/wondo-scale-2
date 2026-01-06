const multer = require('multer');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Language = require('../models/Language');
const ffmpeg = require('fluent-ffmpeg');
require('dotenv').config();
const logger = require('../lib/logger');

// Set up Multer with custom file name and validation for image types
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/'); // Uploads folder
    },
    filename: (req, file, cb) => {
        const timestamp = Date.now();
        const randomNum = Math.floor(Math.random() * 1E9); // Generates a random number
        const filename = `dp-${timestamp}-${randomNum}${path.extname(file.originalname)}`; // Custom file name
        cb(null, filename); // Set custom file name
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 1024 * 1024 * 100 }, // Increase to 100MB for videos (adjust as needed)
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const mime = file.mimetype;

        logger.info('Uploaded File Extension:', ext);
        logger.info('Uploaded MIME Type:', mime);

        const allowedExtensions = /jpeg|jpg|png|mp4|mpeg|avi|mov/;
        const allowedMimeTypes = [
            'image/jpeg',
            'image/png',
            'video/mp4',
            'video/mpeg',
            'video/avi',
            'video/quicktime', // this is key for .mov
        ];

        const extname = allowedExtensions.test(ext);
        const mimetype = allowedMimeTypes.includes(mime);

        if (extname && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Only images (jpeg, jpg, png) and videos (mp4, mpeg, avi, mov) are allowed!'));
        }
    }

});

// Image upload handler
const uploadDp = async (req, res) => {
    const authToken = req.headers['authorization'];

    if (!authToken) {
        return res.status(401).json({
            success: false,
            message: 'Auth token is required.',
            data: null
        });
    }

    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: 'Profile picture (dp) is required.',
            data: null
        });
    }

    try {
        const token = authToken.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id;

        // Find user by ID
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(200).json({
                success: true,
                message: 'User not found.',
                data: null
            });
        }

        // Check if the user has a previous dp and delete it
        if (user.dp) {
            const oldImagePath = path.join(__dirname, '../uploads/', user.dp);
            if (fs.existsSync(oldImagePath)) {
                fs.unlinkSync(oldImagePath); // Remove old image
            }
        }

        // Update user dp with the new file name (without 'uploads\\')
        user.dp = req.file.filename; // Only save the file name
        await user.save();
        const languages = await Language.findAll({ where: { uid: user.id } });
        const { ...userData } = user.get({ plain: true });

        return res.status(200).json({
            success: true,
            message: 'Profile picture uploaded successfully.',
            data: {
                user: {
                    ...userData,
                    languages
                }
            }
        });
    } catch (err) {
        return res.status(400).json({
            success: false,
            message: 'Invalid or expired auth token.',
            data: null
        });
    }
};


const uploadVideoAndImage = async (req, res) => {
    // Check if at least one file is uploaded
    if (!req.files || (!req.files.video && !req.files.image)) {
        return res.status(400).json({
            success: false,
            message: 'At least one file (video or image) is required.',
            data: null
        });
    }

    try {
        let videoFileName = req.files.video ? req.files.video[0].filename : null;
        let imageFileName = req.files.image ? req.files.image[0].filename : null;

        return res.status(200).json({
            success: true,
            message: 'Files uploaded successfully.',
            data: { imageFileName, videoFileName }
        });

    } catch (err) {
        logger.error('Error in uploadVideoAndImage:', err);

        // Cleanup uploaded files if processing fails
        if (req.files.video && fs.existsSync(req.files.video[0].path)) {
            fs.unlinkSync(req.files.video[0].path);
        }
        if (req.files.image && fs.existsSync(req.files.image[0].path)) {
            fs.unlinkSync(req.files.image[0].path);
        }

        return res.status(500).json({
            success: false,
            message: 'Failed to process files.',
            data: null
        });
    }
};




module.exports = {
    uploadDp,
    uploadVideoAndImage,
    upload
};

// Create router
// const router = express.Router();
// router.post('/upload-dp', upload.single('dp'), uploadDp);
// module.exports = router;
