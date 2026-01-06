const express = require("express");

const {
    getUserWalletAndPayments,
    createStripeAccount,
    generateOnboardingLink,
    checkStripeStatus,
    withdrawFunds, updateWalletBalance
} = require("../controllers/WalletController");
// const { authenticate } = require('../middlewares/middleware');

const router = express.Router();

router.get("/:id", getUserWalletAndPayments);

// routes/stripeRoutes.js
router.post("/create-account", createStripeAccount);
router.post("/onboard-link", generateOnboardingLink);
router.get("/account-status/:userId", checkStripeStatus);
router.post("/withdraw", withdrawFunds);
router.post("/update-wallet", updateWalletBalance);

module.exports = router;