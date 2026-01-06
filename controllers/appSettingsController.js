const AppNoti = require('../models/AppNoti');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const User = require('../models/User');
const logger = require('../lib/logger');




/** helper: accept 1/0, true/false, "1"/"0", "true"/"false" */
function toFlag(v) {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v === 1;
    if (v == null) return false;
    const s = String(v).trim().toLowerCase();
    return s === '1' || s === 'true' || s === 'yes';
}



module.exports = {
    /**
     * GET /api/notifications/status/:uid
     */
    getNotificationStatus: async (req, res) => {
        try {
            const userId = req.params.uid;
            if (!userId) {
                return res.status(400).json({ success: false, message: 'uid is required', data: null });
            }

            let settings = await AppNoti.findOne({ where: { user_id: userId } });

            // if not found, create with defaults (all off)
            if (!settings) {
                settings = await AppNoti.create({
                    user_id: userId,
                    app_notifications_enabled: false,
                    order_notifications_enabled: false,
                    booking_notifications_enabled: false,
                    message_notifications_enabled: false
                });
            }

            return res.status(200).json({
                success: true,
                message: 'Notification settings fetched successfully',
                data: settings
            });
        } catch (error) {
            logger.error('getNotificationStatus error:', error);
            return res.status(500).json({
                success: false,
                message: 'Server error',
                data: null
            });
        }
    },












    /**
     * PUT /api/notifications/update
     * Body:
     * {
     *   "user_id": 1,
     *   "app_noti_enabled": 1,
     *   "order_noti_enabled": 1,
     *   "booking_noti_enabled": 1,
     *   "message_noti_enabled": 1
     * }
     */
    updateNotificationSettings: async (req, res) => {
        try {
            const userId = req.body.user_id;
            if (!userId) {
                return res.status(400).json({ success: false, message: 'user_id is required', data: null });
            }

            // Map your incoming names -> DB column names
            const app_notifications_enabled = toFlag(req.body.app_noti_enabled);
            const order_notifications_enabled = toFlag(req.body.order_noti_enabled);
            const booking_notifications_enabled = toFlag(req.body.booking_noti_enabled);
            const message_notifications_enabled = toFlag(req.body.message_noti_enabled);

            let settings = await AppNoti.findOne({ where: { user_id: userId } });

            if (!settings) {
                // create
                settings = await AppNoti.create({
                    user_id: userId,
                    app_notifications_enabled,
                    order_notifications_enabled,
                    booking_notifications_enabled,
                    message_notifications_enabled
                });
            } else {
                // update
                await settings.update({
                    app_notifications_enabled,
                    order_notifications_enabled,
                    booking_notifications_enabled,
                    message_notifications_enabled
                });
            }

            return res.status(200).json({
                success: true,
                message: 'Notification preferences updated successfully',
                data: settings
            });
        } catch (error) {
            logger.error('updateNotificationSettings error:', error);
            return res.status(500).json({
                success: false,
                message: 'Server error',
                data: null
            });
        }
    },













    /**
     * POST /api/users/account-status
     * Body: { uid?, status: "deactivated"|"deleted", reason?: string }
     * If you already use auth middleware, it will use req.user.id, otherwise pass uid in body.
     */
    updateAccountStatus: async (req, res) => {
        try {
            const uid = req.user?.id ?? req.body.uid;
            const { status, reason } = req.body || {};

            if (!uid || !status || !reason) {
                return res.status(400).json({ success: false, message: 'uid, status and reason are required.' });
            }

            const allowed = new Set(['deactivated', 'deleted']);
            if (!status || !allowed.has(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid status. Allowed: "deactivated", "deleted".'
                });
            }

            const user = await User.findOne({ where: { id: uid } });
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found.' });
            }

            user.accountStatus = status;
            user.accountStatusReason = reason ?? null;

            // Optional hygiene:
            // if (status === 'deactivated' || status === 'deleted') {
            //   user.isOnline = false;
            //   user.authToken = null;
            //   user.blockStatus = 1;
            // }

            await user.save();

            return res.json({
                success: true,
                message: `Account ${status} successfully.`,
                data: {
                    id: user.id,
                    accountStatus: user.accountStatus,
                    accountStatusReason: user.accountStatusReason,
                    updatedAt: user.updatedAt
                }
            });
        } catch (err) {
            logger.error('updateAccountStatus error:', err);
            return res.status(500).json({ success: false, message: 'Server error.' });
        }
    },










    /**
     * POST /api/confirm-password/:uid
     * Body: { password: string }
     * Returns: { success: true, valid: boolean }
     */
    confirmPassword: async (req, res) => {
        try {
            const { uid } = req.params;
            const { password } = req.body || {};
            if (!uid) return res.status(400).json({ success: false, message: 'uid is required.' });
            if (!password) return res.status(400).json({ success: false, message: 'password is required.' });

            const user = await User.findOne({
                where: { id: uid },
                attributes: ['id', 'password']
            });

            if (!user) {
                // keep shape same (no user existence leak)
                return res.status(200).json({ success: true, valid: false });
            }

            const match = await bcrypt.compare(password, user.password);
            return res.status(200).json({ success: true, valid: !!match });
        } catch (err) {
            logger.error('confirmPassword error:', err);
            return res.status(500).json({ success: false, message: 'Server error.' });
        }
    }
};
