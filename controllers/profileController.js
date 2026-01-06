const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
require('dotenv').config();
const User = require('../models/User'); // Adjust the path according to your project structure
const Language = require('../models/Language')
const Continent = require('../models/Continent')
const Country = require('../models/Country')
const City = require('../models/City')
const TravelingSchedule = require('../models/TravelingSchedule')
const Review = require('../models/Review')
const { Op } = require('sequelize');
const logger = require('../lib/logger');
// const redis = require('../lib/redisClient');


// Generate a random 6-digit code
const crypto = require('crypto');
const twilio = require('twilio');

// Initialize Twilio Client
const client = new twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// Store verification codes temporarily in memory
// const verificationCodes = {};

// Function to generate a random 6-digit code
const generateRandomCode = () => {
    return crypto.randomInt(100000, 999999).toString();
};

const getTravelingSchedule = async (req, res) => {
    try {
        const { id } = req.params;

        // Find the traveling schedule by ID
        const travelingSchedule = await TravelingSchedule.findOne({
            where: { id },
        });

        // Check if the traveling schedule exists
        if (!travelingSchedule) {
            return res.status(404).json({
                success: false,
                message: 'Traveling schedule not found',
                data: null,
            });
        }

        // Return the traveling schedule data in the specified format
        res.status(200).json({
            success: true,
            message: 'Traveling schedule retrieved successfully',
            data: travelingSchedule,
        });
    } catch (error) {
        logger.error('Error fetching traveling schedule:', error);
        res.status(500).json({
            success: false,
            message: 'An error occurred while fetching the traveling schedule',
            data: null,
        });
    }
};






const updateProfile = async (req, res) => {
    try {
        const authHeader = req.headers['authorization'];
        if (!authHeader) {
            return res.status(401).json({ success: false, message: 'Auth token is required.', data: null });
        }

        const token = authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).json({ success: false, message: 'Bearer token missing.', data: null });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (err) {
            return res.status(401).json({ success: false, message: 'Invalid or expired auth token.', data: null });
        }

        const userId = decoded.id;

        // ✅ Find user
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.', data: null });
        }

        // ✅ Update only fields you want
        const { name, gender, address, about, lat, lng } = req.body;
        if (name) user.name = name;
        if (gender) user.gender = gender;
        if (address) user.address = address;
        if (about) user.about = about;
        if (lat) user.lat = parseFloat(lat);
        if (lng) user.lng = parseFloat(lng);

        await user.save();

        const languages = await Language.findAll({ where: { uid: user.id } });
        const userData = user.get({ plain: true });

        return res.status(200).json({
            success: true,
            message: 'Profile updated successfully.',
            data: { user: { ...userData, languages } }
        });

    } catch (err) {
        return res.status(500).json({ success: false, message: 'Something went wrong.', data: null });
    }
};




const updatePassword = async (req, res) => {
    try {
        const { email, type, password } = req.body;

        // Validate required fields
        if (!email || !type || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email, type, and password are required.',
                data: null
            });
        }

        // Validate type
        const validTypes = ['shopper', 'buyer'];
        if (!validTypes.includes(type)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid user type. Must be "shopper" or "buyer".',
                data: null
            });
        }

        // 🔐 STRONG PASSWORD VALIDATION
        const strongPasswordRegex =
            /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[@$!%*?&^#])[A-Za-z\d@$!%*?&^#]{8,}$/;

        if (!strongPasswordRegex.test(password)) {
            return res.status(400).json({
                success: false,
                message:
                    'Password must be at least 8 characters long, include uppercase, lowercase, number, and special character.',
                data: null
            });
        }

        // Find the user by email and userType
        const user = await User.findOne({
            where: { email, userType: type }
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found.',
                data: null
            });
        }

        // Hash the new password
        const hashedPassword = await bcrypt.hash(password, 10);
        user.password = hashedPassword;

        // Save updated user
        await user.save();

        const { password: _, authToken, ...userData } = user.get({ plain: true });

        return res.status(200).json({
            success: true,
            message: 'Password updated successfully.',
            data: { user: userData }
        });

    } catch (err) {
        logger.error('❌ Error updating password:', err);
        return res.status(500).json({
            success: false,
            message: 'Internal server error.',
            data: null
        });
    }
};






const updateExperience = async (req, res) => {
    const authToken = req.headers['authorization'];

    if (!authToken) {
        return res.status(401).json({
            success: false,
            message: 'Auth token is required.',
            data: null
        });
    }

    try {
        const token = authToken.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id;

        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({
                success: true,
                message: 'User not found.',
                data: null
            });
        }

        const { experience, thumbnailUrl, videoUrl } = req.body;

        // Ensure experience is provided (only this field is required now)
        if (!experience) {
            return res.status(400).json({
                success: false,
                message: 'Experience field is required.',
                data: null
            });
        }

        // Update fields conditionally
        user.experience = experience;

        if (thumbnailUrl) {
            user.thumbnailUrl = thumbnailUrl;
        }

        if (videoUrl) {
            user.videoUrl = videoUrl;
        }

        // Only update status if it's not already 2 or 3
        if (user.status !== 2 && user.status !== 3) {
            user.status = 2;
        }

        await user.save();

        const languages = await Language.findAll({ where: { uid: user.id } });
        const { ...userData } = user.get({ plain: true });

        return res.status(200).json({
            success: true,
            message: 'Experience updated successfully.',
            data: {
                user: {
                    ...userData,
                    languages
                }
            }
        });
    } catch (err) {
        logger.error('Token verification error:', err);
        return res.status(400).json({
            success: false,
            message: 'Invalid or expired auth token.',
            data: null
        });
    }
};

const updateServiceType = async (req, res) => {
    const authToken = req.headers['authorization'];

    if (!authToken) {
        return res.status(401).json({
            success: false,
            message: 'Auth token is required.',
            data: null
        });
    }

    try {
        const token = authToken.split(' ')[1]; // Extract the token

        const decoded = jwt.verify(token, process.env.JWT_SECRET); // Verify the token

        const userId = decoded.id; // Extract user ID

        // Find the user by ID
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({
                success: true,
                message: 'User not found.',
                data: null
            });
        }

        const { serviceType } = req.body;

        // Ensure all required fields are provided
        if (!serviceType) {
            return res.status(400).json({
                success: false,
                message: 'ServiceType fields are required.(serviceType)',
                data: null
            });
        }



        user.serviceType = serviceType;

        // Save the updated profile
        await user.save();
        const languages = await Language.findAll({ where: { uid: user.id } });
        const { ...userData } = user.get({ plain: true });


        return res.status(200).json({
            success: true,
            message: 'ServiceType updated successfully.',
            data: {
                user: {
                    ...userData,
                    languages
                }
            }
        });
    } catch (err) {
        logger.error('Token verification error:', err); // Log the error
        return res.status(400).json({
            success: false,
            message: 'Invalid or expired auth token.',
            data: null
        });
    }
};


const uploadLanguages = async (req, res) => {
    const authToken = req.headers['authorization'];

    if (!authToken) {
        return res.status(401).json({
            success: false,
            message: 'Auth token is required.',
            data: null
        });
    }

    try {
        const token = authToken.split(' ')[1]; // Extract the token
        const decoded = jwt.verify(token, process.env.JWT_SECRET); // Verify the token
        const userId = decoded.id; // Extract user ID

        // Find the user by ID
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({
                success: true,
                message: 'User not found.',
                data: null
            });
        }



        // Extract languages from request body
        const { language } = req.body;

        // Ensure languages array is provided
        if (!language || !Array.isArray(language)) {
            return res.status(400).json({
                success: false,
                message: 'Language array is required.',
                data: null
            });
        }

        // Update user status to 1 (if needed)
        user.status = 3; // Hardcode status as 1
        await user.save();

        await Language.destroy({ where: { uid: user.id } }); // Remove existing languages

        const languageEntries = language.map(lang => ({
            uid: user.id,
            lang: lang.lang,
            level: lang.level
        }));

        await Language.bulkCreate(languageEntries);

        const languages = await Language.findAll({ where: { uid: user.id } });
        const { ...userData } = user.get({ plain: true });


        return res.status(200).json({
            success: true,
            message: 'languages updated successfully.',
            data: {
                user: {
                    ...userData,
                    languages
                }
            }
        });
    } catch (err) {
        logger.error('Token verification error:', err); // Log the error
        return res.status(400).json({
            success: false,
            message: 'Invalid or expired auth token.',
            data: null
        });
    }
};


// Send verification code via Twilio or fallback
// without Redis
const sendVerificationCode = async (req, res) => {
    const { phone, uid } = req.body;

    if (!phone || !uid) {
        return res.status(400).json({
            success: false,
            message: 'Phone and user id are required.',
            data: null
        });
    }

    try {
        const user = await User.findByPk(uid);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found.',
                data: null
            });
        }

        const code = crypto.randomInt(100000, 999999).toString();

        // ⏰ Expiry: 10 minutes
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        // Save OTP in DB
        user.phoneOtp = code;
        user.phoneOtpExpiresAt = expiresAt;
        await user.save();

        // await client.messages.create({
        //     body: `Your Wondo verification code is ${code}`,
        //     from: process.env.TWILIO_PHONE_NUMBER,
        //     to: phone
        // });

        return res.status(200).json({
            success: false,
            message: 'Twilio failed — test code: ' + code,
            data: null
        });

    } catch (error) {
        logger.error('Twilio OTP Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to send OTP.',
            data: null
        });
    }
};


// with Redis
// const sendVerificationCode = async (req, res) => {
//     const { phone } = req.body;

//     if (!phone) {
//         return res.status(400).json({
//             success: false,
//             message: 'Phone number is required.',
//             data: null
//         });
//     }

//     // Generate code
//     const code = crypto.randomInt(100000, 999999).toString();

//     try {
//         // Save code in Redis for 5 minutes
//         await redis.set(`phone_otp:${phone}`, code, { EX: 300 });

//         // Send SMS using Twilio
//         await client.messages.create({
//             body: `Your verification code is ${code}`,
//             from: process.env.TWILIO_PHONE_NUMBER,
//             to: phone
//         });

//         return res.status(200).json({
//             success: true,
//             message: 'Verification code sent.',
//             data: null
//         });
//     } catch (error) {
//         logger.error('Twilio error:', error.message);

//         // Still return OTP in dev fallback
//         return res.status(500).json({
//             success: false,
//             message: 'Twilio failed — test code: ' + code,
//             data: null
//         });
//     }
// };






// Verify the code sent to the user
// without redis
const verifyCode = async (req, res) => {
    const { phone, code, uid } = req.body;

    if (!phone || !code || !uid) {
        return res.status(400).json({
            success: false,
            message: 'Phone, code and user id are required.',
            data: null
        });
    }

    try {
        const user = await User.findByPk(uid);

        if (!user || !user.phoneOtp) {
            return res.status(400).json({
                success: false,
                message: 'OTP not found or expired.',
                data: null
            });
        }

        // ⏰ Expiry check
        if (new Date() > user.phoneOtpExpiresAt) {
            return res.status(400).json({
                success: false,
                message: 'OTP expired.',
                data: null
            });
        }

        // ❌ Code mismatch
        if (user.phoneOtp !== code) {
            return res.status(400).json({
                success: false,
                message: 'Invalid OTP.',
                data: null
            });
        }

        // ✅ OTP verified → Save phone
        user.phoneNumber = phone;

        // 🧹 Remove OTP
        user.phoneOtp = null;
        user.phoneOtpExpiresAt = null;

        await user.save();

        return res.status(200).json({
            success: true,
            message: 'Phone number verified successfully.',
            data: {
                phone: user.phoneNumber
            }
        });

    } catch (error) {
        logger.error('OTP Verification Error:', error);

        return res.status(500).json({
            success: false,
            message: 'OTP verification failed.',
            data: null
        });
    }
};


// with redis
// const verifyCode = async (req, res) => {
//     const { phone, code } = req.body;

//     if (!phone || !code) {
//         return res.status(400).json({
//             success: false,
//             message: 'Phone and code are required.',
//             data: null
//         });
//     }

//     try {
//         // Get stored code from Redis
//         const storedCode = await redis.get(`phone_otp:${phone}`);

//         if (!storedCode) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'Code expired or not found.',
//                 data: null
//             });
//         }

//         if (storedCode !== code) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'Invalid code.',
//                 data: null
//             });
//         }

//         // OTP is valid → delete it
//         await redis.del(`phone_otp:${phone}`);

//         return res.status(200).json({
//             success: true,
//             message: 'Verification successful.',
//             data: null
//         });

//     } catch (error) {
//         logger.error('OTP Verification Error:', error);

//         return res.status(500).json({
//             success: false,
//             message: 'OTP verification failed.',
//             data: null
//         });
//     }
// };



// Get all continents
const getContinents = async (req, res) => {
    try {
        const continents = await Continent.findAll();
        return res.status(200).json({
            success: true,
            message: 'Continents retrieved successfully.',
            data: { continents: continents, }
        });
    } catch (error) {
        logger.error('Error fetching continents:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve continents.',
            data: null,
        });
    }
};

// Get all countries
const getCountries = async (req, res) => {
    try {
        const countries = await Country.findAll();
        return res.status(200).json({
            success: true,
            message: 'Countries retrieved successfully.',
            data: { countries: countries, }
        });
    } catch (error) {
        logger.error('Error fetching countries:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve countries.',
            data: null,
        });
    }
};

// Get all cities
const getCities = async (req, res) => {
    try {
        const cities = await City.findAll();
        return res.status(200).json({
            success: true,
            message: 'Cities retrieved successfully.',
            data: { cities: cities, }
        });
    } catch (error) {
        logger.error('Error fetching cities:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve cities.',
            data: null,
        });
    }
};


// controllers/locationController.js

// const getContinentsWithCountriesAndCities = async (req, res) => {
//     try {
//         // Fetch all continents
//         const continents = await Continent.findAll();

//         // Prepare an array to hold the response data
//         const continentsWithCountriesAndCities = await Promise.all(
//             continents.map(async (continent) => {
//                 // Fetch countries for each continent
//                 const countries = await Country.findAll({
//                     where: { continentId: continent.id },
//                 });

//                 // For each country, fetch its cities
//                 const countriesWithCities = await Promise.all(
//                     countries.map(async (country) => {
//                         const cities = await City.findAll({
//                             where: { countryId: country.id },
//                         });

//                         return {
//                             ...country.toJSON(), // Include country details
//                             cities, // Attach the cities array
//                         };
//                     })
//                 );

//                 return {
//                     ...continent.toJSON(), // Include continent details
//                     countries: countriesWithCities, // Attach the countries array
//                 };
//             })
//         );

//         return res.status(200).json({
//             success: true,
//             message: 'Continents with countries and cities retrieved successfully.',
//             data: {continents:continentsWithCountriesAndCities,}
//         });
//     } catch (error) {
//         logger.error('Error fetching continents with countries and cities:', error);
//         return res.status(500).json({
//             success: false,
//             message: 'Failed to retrieve continents with countries and cities.',
//             data: null,
//         });
//     }
// };



const getContinentsWithCountriesAndCities = async (req, res) => {
    try {
        // 1) Load all continents → countries → cities in ONE JOIN QUERY
        const continents = await Continent.findAll({
            include: [
                {
                    model: Country,
                    as: "countries",
                    include: [
                        {
                            model: City,
                            as: "cities"
                        }
                    ]
                }
            ]
        });

        // 2) Get shopper counts grouped by city in ONE query
        const shopperCounts = await User.findAll({
            attributes: [
                [sequelize.fn("COUNT", sequelize.col("id")), "total"],
                "address"
            ],
            where: { userType: "shopper" },
            group: ["address"]
        });

        // Helper: extract city name and map counts
        const countMap = {};
        shopperCounts.forEach(item => {
            const address = item.address || "";
            const count = item.dataValues.total;

            countMap[address] = count;
        });

        // 3) Attach shopper count to each city
        const data = continents.map(continent => ({
            ...continent.toJSON(),
            countries: continent.countries.map(country => ({
                ...country.toJSON(),
                cities: country.cities.map(city => ({
                    ...city.toJSON(),
                    shopperCount:
                        countMap[city.title] || 0 // match by city.title inside address
                }))
            }))
        }));

        return res.status(200).json({
            success: true,
            message: "Continents with countries & cities loaded fast.",
            data: { continents: data }
        });

    } catch (error) {
        logger.error("Optimized location error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load data",
            data: null
        });
    }
};



// controllers/locationController.js

const getCountriesWithCities = async (req, res) => {
    try {
        const countries = await Country.findAll({
            include: [
                {
                    model: City,
                    as: "cities"
                }
            ]
        });

        return res.status(200).json({
            success: true,
            message: "Countries with cities loaded fast.",
            data: { countries }
        });
    } catch (error) {
        logger.error("Error fetching countries with cities:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve countries with cities.",
            data: null
        });
    }
};






// Create a new traveling schedule
const createTravelingSchedule = async (req, res) => {
    try {
        const { shopperId, fromCountry, fromCity, toCountry, toCity, notravelers, travelDate, returnDate } = req.body;

        // Check if all required fields are provided
        if (!shopperId || !fromCountry || !fromCity || !toCountry || !notravelers || !toCity || !travelDate || !returnDate) {
            return res.status(400).json({
                success: false,
                message: 'All required fields must be provided (shopperId, fromCountry, fromCity, notravelers, toCountry, toCity, travelDate,returnDate).',
                data: null
            });
        }

        // Create a new traveling schedule
        const newSchedule = await TravelingSchedule.create({
            shopperId,
            fromCountry,
            fromCity,
            toCountry,
            notravelers,
            toCity,
            status: 0, // Set default status
            travelDate,
            returnDate
        });

        return res.status(201).json({
            success: true,
            message: 'Traveling schedule created successfully.',
            data: { schedule: newSchedule }
        });
    } catch (error) {
        logger.error('Error creating traveling schedule:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create traveling schedule.',
            data: null
        });
    }
};


// Get a schedule by shopper ID with pagination
const getTravelingScheduleByShopperId = async (req, res) => {
    try {
        const { shopperId, page = 1, limit = 10 } = req.body;

        if (!shopperId) {
            return res.status(400).json({
                success: false,
                message: 'Shopper ID is required.(shopperId)',
                data: null
            });
        }

        const pageNumber = parseInt(page, 10);
        const limitNumber = parseInt(limit, 10);
        const offset = (pageNumber - 1) * limitNumber;

        // Find schedules with pagination
        const { count, rows } = await TravelingSchedule.findAndCountAll({
            where: { shopperId },
            order: [['createdAt', 'DESC']],
            limit: limitNumber,
            offset: offset
        });

        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: true,
                message: 'No traveling schedules found for this shopper.',
                data: null
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Traveling schedules retrieved successfully.',
            data: {
                schedules: rows,
                pagination: {
                    total: count,
                    page: pageNumber,
                    limit: limitNumber,
                    totalPages: Math.ceil(count / limitNumber)
                }
            }
        });
    } catch (error) {
        logger.error('Error fetching traveling schedules by shopper ID:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve traveling schedules.',
            data: null
        });
    }
};


// Get a schedule by ID
const getTravelingScheduleById = async (req, res) => {
    try {
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'ID is required.',
                data: null
            });
        }
        const schedule = await TravelingSchedule.findByPk(id);

        if (!schedule) {
            return res.status(404).json({
                success: false,
                message: 'Traveling schedule not found.',
                data: null
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Traveling schedule retrieved successfully.',
            data: { schedule: schedule }
        });
    } catch (error) {
        logger.error('Error fetching traveling schedule:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve traveling schedule.',
            data: null
        });
    }
};


// Update a traveling schedule
const updateTravelingSchedule = async (req, res) => {
    try {
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'ID is required.',
                data: null
            });
        }
        const { fromCountry, fromCity, toCountry, toCity, status, notravelers, travelDate, returnDate } = req.body;

        // Find the schedule by ID
        const schedule = await TravelingSchedule.findByPk(id);

        if (!schedule) {
            return res.status(404).json({
                success: false,
                message: 'Traveling schedule not found.',
                data: null
            });
        }

        // Update schedule details
        schedule.fromCountry = fromCountry || schedule.fromCountry;
        schedule.fromCity = fromCity || schedule.fromCity;
        schedule.toCountry = toCountry || schedule.toCountry;
        schedule.notravelers = notravelers || schedule.notravelers;
        schedule.toCity = toCity || schedule.toCity;
        schedule.status = status || schedule.status;
        schedule.travelDate = travelDate || schedule.travelDate;
        schedule.returnDate = returnDate || schedule.returnDate;

        // Save the updated schedule
        await schedule.save();

        return res.status(200).json({
            success: true,
            message: 'Traveling schedule updated successfully.',
            data: { schedule: schedule }
        });
    } catch (error) {
        logger.error('Error updating traveling schedule:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to update traveling schedule.',
            data: null
        });
    }
};

// Delete a traveling schedule
const deleteTravelingSchedule = async (req, res) => {
    try {
        const { id } = req.query;

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'ID is required.',
                data: null
            });
        }

        // Find the schedule by ID
        const schedule = await TravelingSchedule.findByPk(id);

        if (!schedule) {
            return res.status(404).json({
                success: false,
                message: 'Traveling schedule not found.',
                data: null
            });
        }

        // Soft delete the schedule by setting deletedAt
        await schedule.destroy();

        return res.status(200).json({
            success: true,
            message: 'Traveling schedule deleted successfully.',
            data: null
        });
    } catch (error) {
        logger.error('Error deleting traveling schedule:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete traveling schedule.',
            data: null
        });
    }
};


const getReviewsByShopperId = async (req, res) => {
    try {
        const { shopperId } = req.body; // Extract shopperId from request body
        if (!shopperId) {
            return res.status(400).json({
                success: false,
                message: 'Shopper ID is required.(shopperId)',
                data: null
            });
        }

        // Fetch reviews for the given shopperId
        const reviews = await Review.findAll({
            where: { shopperId: shopperId },
        });

        // Prepare an array to hold reviews with their associated user data
        const reviewsWithUsers = await Promise.all(
            reviews.map(async (review) => {
                // Fetch user for each review based on uid
                const user = await User.findOne({
                    where: { id: review.uid }, // Adjust if uid is not directly the user ID
                    // Include necessary user fields
                });

                return {
                    ...review.toJSON(), // Include review details
                    user, // Attach the user object
                };
            })
        );

        if (!reviewsWithUsers || reviewsWithUsers.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'No reviews found for this shopper.',
                data: null
            });
        }

        // Calculate total number of reviews
        const totalReviews = reviewsWithUsers.length;
        const averageRating = (
            reviewsWithUsers.reduce((sum, review) => sum + review.rating, 0) / totalReviews
        );

        const reviewCounts = {
            oneStar: reviews.filter(review => review.rating >= 1 && review.rating < 2).length,
            twoStar: reviews.filter(review => review.rating >= 2 && review.rating < 3).length,
            threeStar: reviews.filter(review => review.rating >= 3 && review.rating < 4).length,
            fourStar: reviews.filter(review => review.rating >= 4 && review.rating < 5).length,
            fiveStar: reviews.filter(review => review.rating === 5).length,
        };


        return res.status(200).json({
            success: true,
            message: 'Reviews and user details retrieved successfully.',
            data: {
                reviewCounts,
                avrage: {
                    totalReviews, // Total number of reviews
                    averageRating: parseFloat(averageRating.toFixed(1))
                }
                ,
                reviews: reviewsWithUsers, // Array of reviews with user details
            },
        });
    } catch (error) {
        logger.error('Error fetching reviews with users:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve reviews with users.',
            data: null,
        });
    }
};





module.exports = {
    updateProfile,
    updatePassword,
    updateExperience,
    updateServiceType,
    uploadLanguages,
    sendVerificationCode,
    verifyCode,
    getContinents,
    getCountries,
    getCities,
    getContinentsWithCountriesAndCities,
    getCountriesWithCities,
    createTravelingSchedule,
    getTravelingScheduleByShopperId,
    updateTravelingSchedule,
    deleteTravelingSchedule,
    getTravelingScheduleById,
    getReviewsByShopperId,
    getTravelingSchedule
};
