const express = require('express');
const router = express.Router();
const { upload, uploadDp, uploadMultipleFiles } = require('../controllers/fileController');

// Route to upload a single file
router.post('/upload_dp', (req, res, next) => {
    upload.single('file')(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message + ' (parameter wrong)',
                data: null
            });
        }
        uploadDp(req, res);
    });
});

// Route to upload multiple files at once
router.post('/upload_multiple', (req, res, next) => {
    // 'files' is the name of the form field; the second parameter (10) is the max number of files allowed
    upload.array('files', 10)(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message + ' (parameter wrong)',
                data: null
            });
        }
        // Now req.files will contain the array of uploaded files.
        uploadMultipleFiles(req, res);
    });
});

module.exports = router;
