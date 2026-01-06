const express = require('express');
const router = express.Router();
const verifyHeaders = require('../middleware/authMiddleware'); // still available if needed
const profileController = require('../controllers/profileController');
const multer = require('multer');
const rateLimit = require('express-rate-limit');   // ⬅️ Add this

// Initialize multer
const upload = multer(); // No options needed for handling form data

// 🔴 Hard limiter for sensitive routes (OTP + password)
const hardLimiter = rateLimit({
    windowMs: 60 * 1000,   // 1 minute
    max: 6,                // 6 requests per minute per IP
    message: {
        success: false,
        message: 'Too many attempts. Please wait a minute and try again.',
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// 🟡 Soft limiter for all other profile routes

const softLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress,
    message: { success: false, message: 'Too many requests.' }
});


// ✅ Apply softLimiter to ALL routes in this router
router.use(softLimiter);

// ----------------------
// Profile routes
// ----------------------

// 🔴 Sensitive: hard limiter + soft limiter (both apply)
router.put(
    '/update-password',
    hardLimiter,
    upload.none(),
    profileController.updatePassword
);

router.post(
    '/send_phone_otp',
    hardLimiter,
    upload.none(),
    profileController.sendVerificationCode
);

router.post(
    '/verify_phone_otp',
    hardLimiter,
    upload.none(),
    profileController.verifyCode
);

// 🟡 Remaining routes: only softLimiter (via router.use)

// Update profile
router.put('/update-profile', upload.none(), profileController.updateProfile);
router.put('/update_experience', upload.none(), profileController.updateExperience);
router.put('/upload_language', profileController.uploadLanguages);
router.put('/update_service_type', upload.none(), profileController.updateServiceType);

router.post('/traveling/schedule/:id', upload.none(), profileController.getTravelingSchedule);

router.get('/continents', profileController.getContinents);
router.get('/countries', profileController.getCountries);
router.get('/cities', profileController.getCities);
router.get(
    '/all_continent_data',
    profileController.getContinentsWithCountriesAndCities
);
router.get(
    '/all_country_data',
    profileController.getCountriesWithCities
);

// Traveling schedules
router.post(
    '/create_schedule',
    upload.none(),
    profileController.createTravelingSchedule
);

router.post(
    '/by_shopper_schedules',
    upload.none(),
    profileController.getTravelingScheduleByShopperId
); // Pagination added by sabir page: 2, limit: 20

router.post(
    '/by_id_schedules',
    upload.none(),
    profileController.getTravelingScheduleById
);

router.put(
    '/update_schedule',
    upload.none(),
    profileController.updateTravelingSchedule
);

router.delete(
    '/delete_schedule',
    upload.none(),
    profileController.deleteTravelingSchedule
);

router.post(
    '/reviewby_shopper',
    upload.none(),
    profileController.getReviewsByShopperId
);

module.exports = router;








// const express = require('express');
// const router = express.Router();
// const verifyHeaders = require('../middleware/authMiddleware'); // Import directly as a function
// const profileController = require('../controllers/profileController');
// const multer = require('multer');

// // Initialize multer
// const upload = multer(); // No options needed for handling form data

// // Apply middleware correctly without the object notation
// router.put('/update-profile', upload.none(), profileController.updateProfile);
// router.put('/update-password', upload.none(), profileController.updatePassword);
// router.put('/update_experience', upload.none(), profileController.updateExperience);
// router.put('/upload_language',profileController.uploadLanguages);
// router.put('/update_service_type', upload.none(), profileController.updateServiceType);
// router.post('/send_phone_otp', upload.none(), profileController.sendVerificationCode);
// router.post('/verify_phone_otp', upload.none(), profileController.verifyCode);
// router.post('/traveling/schedule/:id', upload.none(), profileController.getTravelingSchedule);

// router.get('/continents', profileController.getContinents);
// router.get('/countries', profileController.getCountries);
// router.get('/cities', profileController.getCities);
// router.get('/all_continent_data', profileController.getContinentsWithCountriesAndCities,);
// router.get('/all_country_data', profileController.getCountriesWithCities,);


// ///
// router.post('/create_schedule', upload.none(), profileController.createTravelingSchedule);

// // Get all traveling schedules
// router.post('/by_shopper_schedules',upload.none(), profileController.getTravelingScheduleByShopperId);

// router.post('/by_id_schedules',upload.none(), profileController.getTravelingScheduleById);


// // Update a traveling schedule by ID
// router.put('/update_schedule', upload.none(), profileController.updateTravelingSchedule);

// // Delete a traveling schedule by ID
// router.delete('/delete_schedule', upload.none(), profileController.deleteTravelingSchedule);


// router.post('/reviewby_shopper', upload.none(), profileController.getReviewsByShopperId);



// module.exports = router;