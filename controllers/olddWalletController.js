// controllers/UserController.js
// Wallet
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Payment = require('../models/payment');
const logger = require('../lib/logger');

const stripe = require("../config/stripeClient");

exports.getUserWalletAndPayments = async (req, res) => {
    try {
        const userId = req.params.id;

        const user = await User.findOne({
            where: { id: userId },
            attributes: ["id", "name"],
            include: [
                {
                    model: Wallet,
                    as: "wallet",
                    attributes: ["id", "userId", "balance", "createdAt", "updatedAt"],
                    include: [
                        {
                            model: Payment,
                            as: "payments",
                            attributes: [
                                "id",
                                "walletId",
                                "amount",
                                "status",
                                "createdAt",
                                "updatedAt",
                            ],
                        },
                    ],
                },
            ],
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
                data: null,
            });
        }

        return res.status(200).json({
            success: true,
            message: "User wallet and payments fetched successfully",
            data: user,
        });
    } catch (err) {
        logger.error("Error fetching user wallet and payments:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            data: null,
        });
    }
};









// 1. Create Connect Account
exports.createStripeAccount = async (req, res) => {
    const { userId } = req.body;
    try {
        const user = await User.findByPk(userId);
        if (!user) return res.status(404).json({ error: "User not found" });

        const account = await stripe.accounts.create({
            type: "express",
            country: "US",
            email: user.email,
            capabilities: {
                transfers: { requested: true },
            },
        });

        user.stripeAccountId = account.id;
        await user.save();

        return res.json({
            success: true,
            message:
                "Stripe account created successfully. Now generate onboarding link.",
            accountId: account.id,
        });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};






// 2. Generate Onboarding Link

exports.generateOnboardingLink = async (req, res) => {
    const { userId } = req.body;
    try {
        const user = await User.findByPk(userId);
        if (!user || !user.stripeAccountId)
            return res.status(404).json({ error: "Stripe account not found" });

        const accountLink = await stripe.accountLinks.create({
            account: user.stripeAccountId,
            refresh_url: `${process.env.FRONTEND_URL}`, // index.html
            return_url: `${process.env.FRONTEND_URL}`, // success screen
            type: "account_onboarding",
        });

        return res.json({
            success: true,
            message: "Redirect user to this link to complete onboarding.",
            url: accountLink.url,
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};






// 3. Check Account Status
exports.checkStripeStatus = async (req, res) => {
    const { userId } = req.params;
    try {
        const user = await User.findByPk(userId);
        if (!user || !user.stripeAccountId)
            return res.status(404).json({ error: "Stripe account not found" });

        const account = await stripe.accounts.retrieve(user.stripeAccountId);

        return res.json({
            success: true,
            payouts_enabled: account.payouts_enabled,
            details_submitted: account.details_submitted,
            charges_enabled: account.charges_enabled,
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};







// 4. Withdraw Money

exports.withdrawFunds = async (req, res) => {
    const { userId, amount } = req.body; // amount in USD

    if (!userId || !amount) {
        return res.status(400).json({
            success: false,
            message: "User ID and amount are required",
            data: null,
        });
    }

    try {
        const user = await User.findByPk(userId);
        if (!user || !user.stripeAccountId) {
            return res.status(404).json({
                success: false,
                message: "Stripe account not found",
                data: null,
            });
        }

        const wallet = await Wallet.findOne({ where: { userId } });
        if (!wallet) {
            return res.status(404).json({
                success: false,
                message: "Wallet not found",
                data: null,
            });
        }

        if (parseFloat(wallet.balance) < parseFloat(amount)) {
            return res.status(400).json({
                success: false,
                message: "Insufficient wallet balance",
                data: { currentBalance: wallet.balance },
            });
        }

        wallet.balance = (parseFloat(wallet.balance) - parseFloat(amount)).toFixed(
            2
        );
        await wallet.save();

        const transfer = await stripe.transfers.create({
            amount: Math.round(amount * 100),
            currency: "usd",
            destination: user.stripeAccountId,
            description: `Withdrawal for user ${user.email}`,
        });

        return res.status(200).json({
            success: true,
            message: "Withdrawal successful",
            data: {
                transfer,
                newBalance: wallet.balance,
            },
        });
    } catch (err) {
        logger.error("ðŸ’¥ Withdrawal Error:", err);
        return res.status(500).json({
            success: false,
            message: "Something went wrong during withdrawal",
            data: { error: err.message },
        });
    }
};









exports.updateWalletBalance = async (req, res) => {
    try {
        const { userId, amount } = req.body;

        if (!userId || typeof amount !== "number") {
            return res.status(400).json({
                success: false,
                message: "userId and numeric amount are required.",
                data: null,
            });
        }

        let wallet = await Wallet.findOne({ where: { userId } });

        // If wallet does not exist, create it with the initial amount (must be >= 0)
        if (!wallet) {
            if (amount < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Cannot create wallet with negative balance.",
                    data: null,
                });
            }

            wallet = await Wallet.create({
                userId,
                balance: amount.toFixed(2),
            });

            return res.status(201).json({
                success: true,
                message: "Wallet created successfully.",
                data: {
                    id: wallet.id,
                    userId: wallet.userId,
                    newBalance: wallet.balance,
                },
            });
        }

        const newBalance = parseFloat(wallet.balance) + amount;

        if (newBalance < 0) {
            return res.status(400).json({
                success: false,
                message: "Insufficient balance. Cannot subtract beyond 0.",
                data: {
                    currentBalance: wallet.balance,
                },
            });
        }

        wallet.balance = newBalance.toFixed(2);
        await wallet.save();

        return res.status(200).json({
            success: true,
            message: "Wallet balance updated successfully.",
            data: {
                id: wallet.id,
                userId: wallet.userId,
                newBalance: wallet.balance,
            },
        });
    } catch (error) {
        logger.error("💥 Wallet Update Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update wallet balance.",
            data: {
                error: error.message,
            },
        });
    }
};
