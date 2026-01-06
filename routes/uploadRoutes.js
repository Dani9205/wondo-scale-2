const express = require('express');
const { upload, uploadImages } = require('../controllers/uploadController');

const router = express.Router();

// Route to handle multiple image uploads
router.post('/', upload.array('images', 10), uploadImages);

module.exports = router;
