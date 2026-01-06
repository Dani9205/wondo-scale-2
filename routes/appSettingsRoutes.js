const express = require('express');
const router = express.Router();
const appSettingsController = require('../controllers/appSettingsController');

// Notification settings
router.get('/notifications/status/:uid', appSettingsController.getNotificationStatus); // Pagination added by sabir page: 2, limit: 20
router.put('/notifications/update', appSettingsController.updateNotificationSettings);

// Account status + password confirmation
router.post('/account-status', appSettingsController.updateAccountStatus);
router.post('/confirm-password/:uid', appSettingsController.confirmPassword);

module.exports = router;
