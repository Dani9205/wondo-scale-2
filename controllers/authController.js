
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
require('dotenv').config();
const axios = require('axios');
const crypto = require('crypto');
const Language = require('../models/Language'); // Import the Language model
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
//const { generateAuthToken } = require('../utils/authToken');
const EmailOtp = require('../models/EmailOtp');
const logger = require('../lib/logger');
const { parsePhoneNumberFromString } = require("libphonenumber-js");

const validatePhone = (phone) => {
    const phoneNumber = parsePhoneNumberFromString(phone);

    if (!phoneNumber) return false;        // Invalid structure
    if (!phoneNumber.isValid()) return false;  // Invalid according to country rules

    return phoneNumber.number;  // Returns formatted E.164 like +923001234567
};

// Generate JWT token
const generateAuthToken = (userId) => {
    const payload = { id: userId }; // Use user ID in the payload
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' }); // Set expiration to 7 days
};

// Configure Nodemailer transporter
const transporter = nodemailer.createTransport({
    host: 'business29-2.web-hosting.com', // ✅ MATCHES CERT
    port: 587,
    secure: false,
    auth: {
        user: process.env.MAIL_USER, // mail@appistansoft.com
        pass: process.env.MAIL_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
});

const sendMailWithTimeout = (mailOptions, timeout = 10000) => {
    return Promise.race([
        transporter.sendMail(mailOptions),
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error('SMTP timeout')), timeout)
        )
    ]);
};


// Temporary storage for OTPs
// const redis = require('../lib/redisClient');

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^\+[1-9]\d{7,14}$/;
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;


// Function to send OTP to user's email
//without redis

const EMAIL_API_URL = 'https://appistanapis.appistansoft.com/api/send-email';

const sendOtp = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Email is required',
            });
        }

        // Generate OTP
        const otp = crypto.randomInt(1000, 9999).toString();

        // Remove old OTPs
        await EmailOtp.destroy({ where: { email } });

        // Save new OTP
        await EmailOtp.create({
            email,
            otp,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
        });

        // Email content
        const emailPayload = {
            email: email,
            title: 'OTP Code',
            description: `
        Your OTP code is:
        ${otp}
        This code will expire in 5 minutes.
      `,
            projectName: 'Wondo',
        };

        // Call Appistan Email API
        const response = await axios.post(EMAIL_API_URL, emailPayload, {
            timeout: 10000,
        });

        // Validate API response
        if (!response.data || response.status !== 200) {
            throw new Error('Email API failed');
        }

        return res.status(200).json({
            success: true,
            message: 'OTP sent successfully',
        });

    } catch (error) {
        console.error('sendOtp error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Failed to send OTP',
        });
    }
};


//with redis
// const sendOtp = async (req, res) => {
//     const { email } = req.body;

//     if (!email) {
//         return res.status(400).json({ success: false, message: 'Email is required', data: null });
//     }

//     const otp = crypto.randomInt(1000, 9999).toString();

//     await redis.set(`email_otp:${email}`, otp, { EX: 300 }); // auto delete after 5 minutes

//     const mailOptions = {
//         from: process.env.MAIL_USER,
//         to: email,
//         subject: 'Your OTP Code from Wondo',
//         text: `Your OTP code is ${otp}`,
//     };

//     transporter.sendMail(mailOptions, (error) => {
//         if (error) {
//             return res.status(500).json({ success: false, message: 'Failed to send OTP', data: null });
//         }

//         return res.status(200).json({ success: true, message: 'OTP sent successfully', data: null });
//     });
// };


// Function to verify OTP
//without redis
const verifyOtp = async (req, res) => {
    const { email, otp } = req.body;

    if (!email || !otp) {
        return res.status(400).json({ success: false, message: 'Email and OTP are required', data: null });
    }

    const record = await EmailOtp.findOne({ where: { email, otp } });

    if (!record) {
        return res.status(400).json({ success: false, message: 'Invalid OTP', data: null });
    }

    if (record.expiresAt < new Date()) {
        await EmailOtp.destroy({ where: { email } });
        return res.status(400).json({ success: false, message: 'OTP expired', data: null });
    }

    await EmailOtp.destroy({ where: { email } });

    return res.status(200).json({ success: true, message: 'OTP verified successfully', data: null });
};

//with redis
// const verifyOtp = async (req, res) => {
//     const { email, otp } = req.body;

//     if (!email || !otp) {
//         return res.status(400).json({ success: false, message: 'Email and OTP are required', data: null });
//     }

//     const storedOtp = await redis.get(`email_otp:${email}`);

//     if (!storedOtp) {
//         return res.status(400).json({ success: false, message: 'OTP expired or not found', data: null });
//     }

//     if (storedOtp !== otp) {
//         return res.status(400).json({ success: false, message: 'Invalid OTP', data: null });
//     }

//     await redis.del(`email_otp:${email}`);

//     return res.status(200).json({ success: true, message: 'OTP verified successfully', data: null });
// };


// User registration
// const registerUser = async (req, res) => {
//     const { email, name, password, userType } = req.body;

//     // Check required fields
//     if (!email || !name || !password || !userType) {
//         return res.status(400).json({
//             success: false,
//             message: 'email, name, password, and userType are required',
//             data: null,
//         });
//     }

//     try {
//         // Check if the email-userType combination exists
//         const existingUser = await User.findOne({ where: { email, userType } });
//         if (existingUser) {
//             return res.status(200).json({
//                 success: false,
//                 message: 'User with this email and userType already exists',
//                 data: null,
//             });
//         }

//         // Hash the password
//         const hashedPassword = await bcrypt.hash(password, 10);

//         let stripeCustomerId = null;

//         // Only create a Stripe customer if the user is a "buyer"
//         if (userType === 'buyer') {
//             const stripeCustomer = await stripe.customers.create({
//                 email: email,
//                 name: name,
//             });

//             if (!stripeCustomer || !stripeCustomer.id) {
//                 return res.status(500).json({ success: false, message: 'Failed to create Stripe customer', data: null });
//             }

//             stripeCustomerId = stripeCustomer.id; // Store Stripe Customer ID
//         }

//         // Create user
//         const user = await User.create({
//             email,
//             name,
//             password: hashedPassword,
//             userType,
//             customerId: stripeCustomerId, // Assign only if buyer, otherwise null
//             status: 0,
//             blockStatus: 0,
//         });

//         // Generate auth token
//         const authToken = generateAuthToken(user.id);
//         user.authToken = authToken;
//         await user.save();

//         res.status(201).json({
//             success: true,
//             message: 'User registered successfully',
//             data: { user },
//         });

//     } catch (error) {
//         logger.error(error);
//         res.status(500).json({
//             success: false,
//             message: 'Internal server error',
//             data: null,
//         });
//     }
// };





const registerUser = async (req, res) => {
    const { email, name, password, userType } = req.body;

    if (!email || !name || !password || !userType) {
        return res.status(400).json({
            success: false,
            message: 'email, name, password, and userType are required',
            data: null,
        });
    }
    // Validate Email
    if (!emailRegex.test(email)) {
        return res.status(400).json({
            success: false,
            message: "Invalid email format",
            data: null
        });
    }

    // Validate Password
    if (!passwordRegex.test(password)) {
        return res.status(400).json({
            success: false,
            message: "Weak password. Must be 8+ chars, include upper, lower, number & symbol.",
            data: null
        });
    }


    try {
        const existingUser = await User.findOne({ where: { email, userType } });
        if (existingUser) {
            return res.status(200).json({
                success: false,
                message: 'User with this email and userType already exists',
                data: null,
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        let stripeCustomerId = null;
        let stripeAccountId = null;

        if (userType === 'buyer') {
            // Create Stripe Customer for buyers
            const stripeCustomer = await stripe.customers.create({
                email: email,
                name: name,
            });

            if (!stripeCustomer || !stripeCustomer.id) {
                return res.status(500).json({ success: false, message: 'Failed to create Stripe customer', data: null });
            }

            stripeCustomerId = stripeCustomer.id;
        }

        if (userType === 'shopper') {
            // Create Stripe Connect Express Account for shoppers
            const stripeAccount = await stripe.accounts.create({
                type: 'express',
                country: 'US', // or adjust per your needs
                email: email,
                capabilities: {
                    transfers: { requested: true },
                },
            });

            if (!stripeAccount || !stripeAccount.id) {
                return res.status(500).json({ success: false, message: 'Failed to create Stripe connect account', data: null });
            }

            stripeAccountId = stripeAccount.id;
        }

        // Create user
        const user = await User.create({
            email,
            name,
            password: hashedPassword,
            userType,
            customerId: stripeCustomerId,
            stripeAccountId: stripeAccountId,
            status: 0,
            blockStatus: 0,
        });

        // Create Wallet
        await Wallet.create({
            userId: user.id,
            balance: 0.00,
        });

        // Generate auth token
        const authToken = generateAuthToken(user.id);
        user.authToken = authToken;
        await user.save();

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: { user },
        });

    } catch (error) {
        logger.error(error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            data: null,
        });
    }
};






///email checking
const checkEmailExists = async (req, res) => {
    const { email } = req.body;

    // Check if email is provided
    if (!email) {
        return res.status(400).json({
            success: false,
            message: 'Email is required',
            data: null,
        });
    }

    try {
        // Check if the email exists in the database
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(200).json({
                success: true,
                message: 'Email already exists',
                data: null,
            });
        }

        // Email does not exist
        return res.status(200).json({
            success: false,
            message: 'Email does not exist',
            data: null,
        });
    } catch (error) {
        logger.error(error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            data: null,
        });
    }
};


//
const signInUser = async (req, res) => {
    const { email, password, userType } = req.body;  // Only declare once

    // Check required fields
    if (!email || !password || !userType) {
        return res.status(400).json({
            success: false,
            message: 'email, password, and userType are required',
            data: null,
        });
    }

    if (!emailRegex.test(email)) {
        return res.status(400).json({
            success: false,
            message: "Invalid email format",
            data: null
        });
    }
 

    try {
        // Find user by email and userType
        const user = await User.findOne({ where: { email, userType } });
        if (!user) {
            // Check if the user exists with the same email but a different userType
            const otherUser = await User.findOne({ where: { email, userType: userType === 'buyer' ? 'shopper' : 'buyer' } });

            if (otherUser) {
                return res.status(200).json({
                    success: false,
                    message: `An account already exists with the email as a ${otherUser.userType}. Please log in with the correct account type.`,
                    data: null,
                });
            }

            return res.status(404).json({
                success: false,
                message: 'Invalid credentials',
                data: null,
            });
        }

        // Verify password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials',
                data: null,
            });
        }

        // Generate new auth token
        const authToken = generateAuthToken(user.id);
        user.authToken = authToken;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: { user: user },
        });
    } catch (error) {
        logger.error(error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            data: null,
        });
    }
};




const getUserData = async (req, res) => {
    const token = req.headers['authorization']?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'No token provided', data: null });
    }

    try {
        // Verify the token and extract user ID
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id;

        // Find the user by ID
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(200).json({ success: false, message: 'User not found', data: null });
        }

        // Check if the token stored in the user record is valid
        if (user.authToken !== token) {
            return res.status(401).json({ success: false, message: 'Expired or invalid token', data: null });
        }

        // Retrieve user's languages
        const languages = await Language.findAll({ where: { uid: user.id } });

        // Exclude sensitive fields from user data
        const { password, authToken, ...userData } = user.get({ plain: true });

        // Respond with user data and languages
        res.status(200).json({
            success: true,
            message: 'User data retrieved successfully',
            data: {
                user: {
                    ...userData,
                    languages: languages || [] // Ensure languages is an array
                }
            }
        });
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ success: false, message: 'Expired token', data: null });
        }

        logger.error(error);
        res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
};




const logoutUser = async (req, res) => {
    const token = req.headers['authorization']?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'No token provided', data: null });
    }

    try {
        // Verify the token and extract user ID
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id;

        // Find the user by ID
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found', data: null });
        }

        // Generate an expired token (1 millisecond)
        const expiredToken = null // Here, we pass 1 millisecond as expiration

        // Update the user's token to the expired one
        user.authToken = expiredToken;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'User logged out successfully',
            data: null
        });
    } catch (error) {
        logger.error(error);
        res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
};




module.exports = {
    sendOtp,
    verifyOtp,
    registerUser,
    signInUser,
    getUserData,
    logoutUser,
    checkEmailExists
};
