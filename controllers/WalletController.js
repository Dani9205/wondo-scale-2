const { User, Wallet, Payment } = require("../models/association");
const stripe = require("../config/stripeClient");
const logger = require("../lib/logger");

// 1. Get Wallet & Payments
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
      data: { user },
    });
  } catch (err) {
    logger.error("Error fetching user wallet and payments:", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      data: { error: err.message },
    });
  }
};

// 2. Create Stripe Connect Account
exports.createStripeAccount = async (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({
      success: false,
      message: "User ID is required",
      data: null,
    });
  }

  try {
    const account = await stripe.accounts.create({
      type: "express",
      capabilities: {
        transfers: { requested: true },
      },
    });

    await User.update(
      { stripeAccountId: account.id },
      { where: { id: userId } }
    );

    return res.status(200).json({
      success: true,
      message: "Stripe account created successfully. Now generate onboarding link.",
      data: {
        accountId: account.id,
      },
    });
  } catch (err) {
    logger.error("💥 Stripe Account Creation Error:", err);
    return res.status(500).json({
      success: false,
      message: "Stripe account creation failed",
      data: {
        error: err.message,
      },
    });
  }
};


// 3. Generate Stripe Onboarding Link
exports.generateOnboardingLink = async (req, res) => {
  const { userId } = req.body;
  try {
    const user = await User.findByPk(userId);
    if (!user || !user.stripeAccountId) {
      return res.status(404).json({
        success: false,
        message: "Stripe account not found",
        data: null,
      });
    }

    const accountLink = await stripe.accountLinks.create({
      account: user.stripeAccountId,
      refresh_url: `${process.env.FRONTEND_URL}/`,
      return_url: `https://apis.appistaan.com/stripeaccounsuccess.html`,
      type: "account_onboarding",
    });


    return res.status(200).json({
      success: true,
      message: "Stripe onboarding link generated",
      data: { url: accountLink.url },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Failed to generate onboarding link",
      data: { error: err.message },
    });
  }
};

// 4. Check Stripe Account Status
exports.checkStripeStatus = async (req, res) => {
  const { userId } = req.params;
  try {
    const user = await User.findByPk(userId);
    if (!user || !user.stripeAccountId) {
      return res.status(404).json({
        success: false,
        message: "Stripe account not found",
        data: null,
      });
    }

    const account = await stripe.accounts.retrieve(user.stripeAccountId);

    return res.status(200).json({
      success: true,
      message: "Stripe account status fetched successfully",
      data: {
        payouts_enabled: account.payouts_enabled,
        details_submitted: account.details_submitted,
        charges_enabled: account.charges_enabled,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve Stripe account status",
      data: { error: err.message },
    });
  }
};

// 5. Withdraw Funds
exports.withdrawFunds = async (req, res) => {
  const { userId, amount } = req.body;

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

    wallet.balance = (parseFloat(wallet.balance) - parseFloat(amount)).toFixed(2);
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
    logger.error("💥 Withdrawal Error:", err);
    return res.status(500).json({
      success: false,
      message: "Something went wrong during withdrawal",
      data: { error: err.message },
    });
  }
};

// 6. Update Wallet Balance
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

    const wallet = await Wallet.findOne({ where: { userId } });

    if (!wallet) {
      return res.status(404).json({
        success: false,
        message: "Wallet not found for this user.",
        data: null,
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
