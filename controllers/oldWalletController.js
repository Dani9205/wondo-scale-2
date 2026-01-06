// controllers/UserController.js
const { User, Wallet, Payment } = require('../models/association');
const logger = require('../lib/logger');

exports.getUserWalletAndPayments = async (req, res) => {
    try {
        const userId = req.params.id;

        const user = await User.findOne({
            where: { id: userId },
            attributes: ['id', 'name'],
            include: [
                {
                    model: Wallet,
                    as: 'wallet',
                    attributes: ['id', 'userId', 'balance', 'createdAt', 'updatedAt'],
                    include: [
                        {
                            model: Payment,
                            as: 'payments',
                            attributes: ['id', 'walletId', 'amount', 'status', 'createdAt', 'updatedAt']
                        }
                    ]
                }
            ]
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
                data: null
            });
        }

        return res.status(200).json({
            success: true,
            message: 'User wallet and payments fetched successfully',
            data: user
        });
    } catch (err) {
        logger.error('Error fetching user wallet and payments:', err);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            data: null
        });
    }
};



// module.exports = { getUserWalletAndPayments };
