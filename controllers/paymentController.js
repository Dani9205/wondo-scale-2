require('dotenv').config();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Payment = require('../models/payment');
const Wallet = require('../models/Wallet');
const sequelize = require('../config/db');
const logger = require('../lib/logger');

// 1. Create a new Customer in Stripe
const createCustomer = async (req, res) => {
    try {
        const { email, name } = req.body;

        // Validate email and name
        if (!email || !name) {
            return res.status(400).json({
                success: false,
                message: 'Email and name are required',
            });
        }

        const customer = await stripe.customers.create({
            email: email,
            name: name,
        });

        // Construct a response that includes the email and name
        res.status(200).json({
            success: true,
            message: 'Customer created successfully',
            data: customer,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to create customer',
            data: { error: error.message },
        });
    }
};


// 2. Create a Payment Intent (with amount conversion and hardcoded currency)
const createPaymentIntent = async (req, res) => {
    try {
        const amount = parseFloat(req.body.amount); // Parse amount as float (e.g., 50.00)
        const customerId = req.body.customerId;

        // Convert amount to cents (smallest currency unit)
        const amountInCents = Math.round(amount * 100);

        const paymentIntent = await stripe.paymentIntents.create({
            amount: amountInCents, // Amount in cents
            currency: 'usd', // Hardcoded currency
            customer: customerId,
            payment_method_types: ['card'],
        });

        res.status(200).json({
            success: true,
            message: 'Payment intent created successfully',
            data: { clientSecret: paymentIntent.client_secret },
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to create payment intent',
            data: { error: error.message },
        });
    }
};


const makePayment = async (req, res) => {
    const t = await sequelize.transaction();

    try {
        const { amount, paymentMethodId, customer_id, walletId, status, orderId } = req.body;

        if (!amount || !paymentMethodId || !customer_id || !walletId || !status) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: amount, paymentMethodId, walletId, status, or customer_id',
            });
        }

        // Step 1: Create Stripe Payment Intent
        const paymentIntent = await stripe.paymentIntents.create({
            amount: Math.round(amount * 100),
            currency: 'usd',
            payment_method: paymentMethodId,
            customer: customer_id,
            confirm: true,
            return_url: 'https://your-frontend-app.com/payment-status',
        });

        // Step 2: If payment succeeded
        if (paymentIntent.status === 'succeeded') {
            const wallet = await Wallet.findByPk(walletId, { transaction: t });

            if (!wallet) {
                await t.rollback();
                return res.status(404).json({
                    success: false,
                    message: 'Wallet not found',
                });
            }

            const floatAmount = parseFloat(amount);

            if (status === 'deposit' || status === 'refund') {
                wallet.balance = parseFloat(wallet.balance) + floatAmount;
            } else if (status === 'purchase') {
                if (parseFloat(wallet.balance) < floatAmount) {
                    await t.rollback();
                    return res.status(400).json({
                        success: false,
                        message: 'Insufficient balance in wallet',
                    });
                }
                wallet.balance = parseFloat(wallet.balance) - floatAmount;
            }

            await wallet.save({ transaction: t });

            // Prepare payment data
            const paymentData = {
                walletId,
                stripePaymentId: paymentIntent.id,
                amount: floatAmount,
                status,
            };

            // Only include orderId if provided
            if (orderId) {
                paymentData.orderId = orderId;
            }

            // Store payment record
            await Payment.create(paymentData, { transaction: t });

            await t.commit();
            return res.status(200).json({
                success: true,
                message: 'Payment successfully processed and stored.',
                data: paymentIntent,
            });
        } else {
            await t.rollback();
            return res.status(202).json({
                success: false,
                message: 'Payment requires further action.',
                next_action: paymentIntent.next_action,
            });
        }
    } catch (error) {
        await t.rollback();

        let errorMessage = 'An unexpected error occurred.';
        if (error.type === 'StripeCardError') {
            errorMessage = 'Card error: ' + error.message;
        } else if (error.type === 'RateLimitError') {
            errorMessage = 'Rate limit exceeded: ' + error.message;
        } else if (error.type === 'StripeInvalidRequestError') {
            errorMessage = 'Invalid request: ' + error.message;
        } else if (error.type === 'StripeAuthenticationError') {
            errorMessage = 'Authentication failure: ' + error.message;
        } else if (error.type === 'StripeAPIError') {
            errorMessage = 'Stripe API error: ' + error.message;
        } else if (error.type === 'StripeConnectionError') {
            errorMessage = 'API connection error: ' + error.message;
        }

        logger.error('Stripe Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to make payment',
            data: { error: errorMessage },
        });
    }
};



module.exports = { createCustomer, createPaymentIntent, makePayment };



















// require('dotenv').config();
// const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// // 1. Create a new Customer in Stripe
// const createCustomer = async (req, res) => {
//     try {
//         const { email, name } = req.body;

//         // Validate email and name
//         if (!email || !name) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'Email and name are required',
//             });
//         }

//         const customer = await stripe.customers.create({
//             email: email,
//             name: name,
//         });

//         // Construct a response that includes the email and name
//         res.status(200).json({
//             success: true,
//             message: 'Customer created successfully',
//             data: customer,
//         });
//     } catch (error) {
//         res.status(500).json({
//             success: false,
//             message: 'Failed to create customer',
//             data: { error: error.message },
//         });
//     }
// };


// // 2. Create a Payment Intent (with amount conversion and hardcoded currency)
// const createPaymentIntent = async (req, res) => {
//     try {
//         const amount = parseFloat(req.body.amount); // Parse amount as float (e.g., 50.00)
//         const customerId = req.body.customerId;

//         // Convert amount to cents (smallest currency unit)
//         const amountInCents = Math.round(amount * 100);

//         const paymentIntent = await stripe.paymentIntents.create({
//             amount: amountInCents, // Amount in cents
//             currency: 'usd', // Hardcoded currency
//             customer: customerId,
//             payment_method_types: ['card'],
//         });

//         res.status(200).json({
//             success: true,
//             message: 'Payment intent created successfully',
//             data: { clientSecret: paymentIntent.client_secret },
//         });
//     } catch (error) {
//         res.status(500).json({
//             success: false,
//             message: 'Failed to create payment intent',
//             data: { error: error.message },
//         });
//     }
// };

// const makePayment = async (req, res) => {
//     try {
//         const { amount, paymentMethodId, customer_id } = req.body;

//         if (!amount || !paymentMethodId || !customer_id) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'Missing required fields: amount, paymentMethodId, or customer_id',
//             });
//         }

//         // Create a PaymentIntent with a return_url for redirect-based payment methods
//         const paymentIntent = await stripe.paymentIntents.create({
//             amount: Math.round(amount * 100), // Convert amount to cents
//             currency: 'usd',
//             payment_method: paymentMethodId,
//             customer: customer_id,
//             confirm: true,
//             return_url: 'https://your-frontend-app.com/payment-status', // Replace with your actual frontend URL
//         });

//         if (paymentIntent.status === 'succeeded') {
//             return res.status(200).json({
//                 success: true,
//                 message: 'Payment successfully processed.',
//                 data: paymentIntent,
//             });
//         } else {
//             return res.status(202).json({
//                 success: false,
//                 message: 'Payment requires further action.',
//                 next_action: paymentIntent.next_action,
//             });
//         }
//     } catch (error) {
//         let errorMessage = 'An unexpected error occurred.';
//         if (error.type === 'StripeCardError') {
//             errorMessage = 'Card error: ' + error.message;
//         } else if (error.type === 'RateLimitError') {
//             errorMessage = 'Rate limit exceeded: ' + error.message;
//         } else if (error.type === 'StripeInvalidRequestError') {
//             errorMessage = 'Invalid request: ' + error.message;
//         } else if (error.type === 'StripeAuthenticationError') {
//             errorMessage = 'Authentication failure: ' + error.message;
//         } else if (error.type === 'StripeAPIError') {
//             errorMessage = 'Stripe API error: ' + error.message;
//         } else if (error.type === 'StripeConnectionError') {
//             errorMessage = 'API connection error: ' + error.message;
//         }

//         logger.error('Stripe Error:', error);

//         return res.status(500).json({
//             success: false,
//             message: 'Failed to make payment',
//             data: { error: errorMessage },
//         });
//     }
// };


// module.exports = { createCustomer, createPaymentIntent, makePayment };
