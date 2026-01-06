const express = require('express');
const router = express.Router();
const verifyHeaders = require('../middleware/authMiddleware'); // Import directly as a function
const dpController = require('../controllers/dpController');
const multer = require('multer');

// Initialize multer
const upload = multer(); // No options needed for handling form data

// Apply middleware correctly without the object notation
router.put('/upload_dp', dpController.upload.single("dp"), dpController.uploadDp);
// Router
router.post('/upload/video', dpController.upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'image', maxCount: 1 }
]), dpController.uploadVideoAndImage);



module.exports = router;