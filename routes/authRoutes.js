// routes/authRoutes.js
const express = require('express');
const rateLimit = require('express-rate-limit');  // <-- Add this
const { ipKeyGenerator } = rateLimit;
const { sendOtp, verifyOtp, registerUser, signInUser, getUserData, logoutUser, checkEmailExists } = require('../controllers/authController'); // Ensure correct path
const multer = require('multer');
const router = express.Router();
const upload = multer();


// 🔴 Hard limiter for sensitive routes (OTP + password)
const hardLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 6,
    keyGenerator: (req, res) => {
        // ✅ REQUIRED for IPv6 safety
        const ipKey = ipKeyGenerator(req, res);

        const phone = req.body.phone || 'unknown';

        return `${ipKey}:${phone}`;
    },
    message: {
        success: false,
        message: 'Too many login attempts. Please wait 1 minute and try again.',
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// 🟡 Soft limiter for all other profile routes
const softLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    keyGenerator: (req, res) => ipKeyGenerator(req, res),
    standardHeaders: true,
    legacyHeaders: false,
});


// OTP routes
router.post('/send-otp', hardLimiter, upload.none(), sendOtp);
router.post('/verify-otp', hardLimiter, upload.none(), verifyOtp);
router.post('/register', softLimiter, upload.none(), registerUser);
router.post('/email_check', softLimiter, upload.none(), checkEmailExists);
router.post('/login', hardLimiter, upload.none(), signInUser);
router.get('/userData', softLimiter, upload.none(), getUserData);
router.post('/logout', softLimiter, upload.none(), logoutUser);

module.exports = router;
