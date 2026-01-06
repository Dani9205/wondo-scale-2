// controllers/userController.js

const { User, Review, sequelize, TravelingSchedule, Favourites, Language } = require('../models/association'); // Correctly import your sequelize instance
const logger = require('../lib/logger');


const getShoppers = async (req, res) => {
    try {
        const { currentUserId, page = 1, limit = 10 } = req.body;

        // Validate currentUserId
        if (!currentUserId) {
            return res.status(400).json({
                success: false,
                message: 'Current user ID is required.',
                data: null
            });
        }

        const pageNumber = parseInt(page, 10);
        const limitNumber = parseInt(limit, 10);
        const offset = (pageNumber - 1) * limitNumber;

        // Count all shoppers (for pagination meta)
        const total = await User.count({
            where: {
                userType: 'shopper',
                status: 3,
                blockStatus: 0,
            }
        });

        // Fetch paginated shoppers
        const shoppers = await User.findAll({
            where: {
                userType: 'shopper',
                status: 3,
                blockStatus: 0,
            },
            limit: limitNumber,
            offset: offset
        });

        if (!shoppers || shoppers.length === 0) {
            return res.status(200).json({
                success: true,
                message: 'No shoppers found with the specified criteria.',
                data: null,
            });
        }

        // Gather related data
        const shopperIds = shoppers.map(shopper => shopper.id);

        const [travelingSchedules, favourites, reviews] = await Promise.all([
            TravelingSchedule.findAll({
                where: { shopperId: shopperIds }
            }),
            Favourites.findAll({
                where: { uid: currentUserId, shopperId: shopperIds },
                attributes: ['shopperId']
            }),
            Review.findAll({
                where: { shopperId: shopperIds },
                attributes: [
                    'shopperId',
                    [sequelize.fn('COUNT', sequelize.col('id')), 'totalReviews'],
                    [sequelize.fn('AVG', sequelize.col('rating')), 'averageRating']
                ],
                group: ['shopperId']
            })
        ]);

        // Review map
        const reviewMap = {};
        reviews.forEach(review => {
            reviewMap[review.shopperId] = {
                totalReviews: review.getDataValue('totalReviews'),
                averageRating: review.getDataValue('averageRating') || 0
            };
        });

        // Format response
        const formattedShoppers = shoppers.map(shopper => {
            const data = shopper.get();

            const schedules = travelingSchedules.filter(s => s.shopperId === data.id);
            const isFav = favourites.some(f => f.shopperId === data.id);

            return {
                ...data,
                fav: isFav,
                totalReviews: reviewMap[data.id]?.totalReviews || 0,
                averageRating: reviewMap[data.id]?.averageRating || 0,
                TravelingSchedules: schedules
            };
        });

        return res.status(200).json({
            success: true,
            message: 'Shoppers retrieved successfully.',
            data: {
                users: formattedShoppers,
                pagination: {
                    total: total,
                    page: pageNumber,
                    limit: limitNumber,
                    totalPages: Math.ceil(total / limitNumber)
                }
            },
        });

    } catch (error) {
        logger.error('Error fetching shoppers:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve shoppers.',
            data: null,
        });
    }
};




const getShoppersByID = async (req, res) => {
    try {
        const { currentUserId, shopperId } = req.body;

        // Check for required IDs
        if (!currentUserId || !shopperId) {
            return res.status(400).json({
                success: false,
                message: 'Current user ID and Shopper ID are required.',
                data: null,
            });
        }

        // Fetch the shopper data
        const shopper = await User.findOne({
            where: {
                id: shopperId,
                userType: 'shopper',
                status: 3,
                blockStatus: 0,
            },
        });

        if (!shopper) {
            return res.status(200).json({
                success: true,
                message: 'No shopper found with the specified criteria.',
                data: null,
            });
        }

        // Fetch related data concurrently using Promise.all
        const [travelingSchedules, favourites, languages, reviews] = await Promise.all([
            TravelingSchedule.findAll({
                where: { shopperId: shopperId }
            }),
            Favourites.findOne({
                where: { uid: currentUserId, shopperId: shopperId },
                attributes: ['id'] // Just need the id to check if it exists
            }),
            Language.findAll({
                where: { uid: shopperId }
            }),
            Review.findAll({
                where: { shopperId: shopperId },
                attributes: [
                    [sequelize.fn('COUNT', sequelize.col('id')), 'totalReviews'],
                    [sequelize.fn('AVG', sequelize.col('rating')), 'averageRating']
                ],
                group: ['shopperId'],
            })
        ]);

        // Format the favorites as boolean
        const fav = !!favourites;

        // Extract totalReviews and averageRating from the reviews data
        const totalReviews = reviews.length > 0 ? reviews[0].getDataValue('totalReviews') : 0;
        const averageRating = reviews.length > 0 ? reviews[0].getDataValue('averageRating') : 0;

        // Prepare the response
        const responseData = {
            ...shopper.get(), // Use the raw shopper object
            totalReviews, // Add totalReviews to the response
            averageRating, // Add averageRating to the response
            fav,
            TravelingSchedules: travelingSchedules,
            languages: languages,
        };

        return res.status(200).json({
            success: true,
            message: 'Shopper retrieved successfully.',
            data: { user: responseData },
        });

    } catch (error) {
        logger.error('Error fetching shopper:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve shopper.',
            data: null,
        });
    }
};



const getFavorites = async (req, res) => {
    try {
        const { currentUserId, page = 1, limit = 10 } = req.body;

        // Validate currentUserId
        if (!currentUserId) {
            return res.status(400).json({
                success: false,
                message: 'Current user ID is required.',
                data: null,
            });
        }

        const pageNumber = parseInt(page, 10);
        const limitNumber = parseInt(limit, 10);
        const offset = (pageNumber - 1) * limitNumber;

        // Fetch all favorite shopper IDs
        const favorites = await Favourites.findAll({
            where: { uid: currentUserId },
            attributes: ['shopperId'],
        });

        if (!favorites || favorites.length === 0) {
            return res.status(200).json({
                success: true,
                message: 'No shoppers found in favorites.',
                data: {
                    users: [],
                    pagination: {
                        total: 0,
                        page: pageNumber,
                        limit: limitNumber,
                        totalPages: 0
                    }
                }
            });
        }

        const favoriteShopperIds = favorites.map(f => f.shopperId);

        // Count total favorites (for pagination)
        const total = await User.count({
            where: {
                id: favoriteShopperIds,
                userType: 'shopper',
                status: 3,
                blockStatus: 0,
            }
        });

        // Paginated favorite shoppers
        const shoppers = await User.findAll({
            where: {
                id: favoriteShopperIds,
                userType: 'shopper',
                status: 3,
                blockStatus: 0,
            },
            limit: limitNumber,
            offset: offset
        });

        // Fetch traveling schedules
        const travelingSchedules = await TravelingSchedule.findAll({
            where: { shopperId: favoriteShopperIds },
        });

        // Fetch reviews
        const reviews = await Review.findAll({
            where: { shopperId: favoriteShopperIds },
            attributes: [
                'shopperId',
                [sequelize.fn('COUNT', sequelize.col('id')), 'totalReviews'],
                [sequelize.fn('AVG', sequelize.col('rating')), 'averageRating'],
            ],
            group: ['shopperId'],
        });

        // Build review map
        const reviewMap = reviews.reduce((acc, review) => {
            acc[review.shopperId] = {
                totalReviews: review.dataValues.totalReviews,
                averageRating: parseFloat(review.dataValues.averageRating) || 0,
            };
            return acc;
        }, {});

        // Format results
        const formattedShoppers = shoppers.map(shopper => {
            const shopperData = shopper.get();

            const schedules = travelingSchedules.filter(
                schedule => schedule.shopperId === shopperData.id
            );

            const reviewData = reviewMap[shopperData.id] || {
                totalReviews: 0,
                averageRating: 0
            };

            return {
                ...shopperData,
                fav: true,
                totalReviews: reviewData.totalReviews,
                averageRating: reviewData.averageRating,
                TravelingSchedules: schedules,
            };
        });

        return res.status(200).json({
            success: true,
            message: 'Favorite shoppers retrieved successfully.',
            data: {
                users: formattedShoppers,
                pagination: {
                    total,
                    page: pageNumber,
                    limit: limitNumber,
                    totalPages: Math.ceil(total / limitNumber)
                }
            },
        });
    } catch (error) {
        logger.error('Error fetching favorites:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve favorite shoppers.',
            data: null,
        });
    }
};




const addToFavorite = async (req, res) => {
    try {
        const { currentUserId, shopperId } = req.body;

        // Check if the required IDs are provided
        if (!currentUserId) {
            return res.status(400).json({
                success: false,
                message: 'Current user ID is required.',
                data: null
            });
        }

        if (!shopperId) {
            return res.status(400).json({
                success: false,
                message: 'Shopper ID is required.',
                data: null
            });
        }

        // Check if the user has already favorited this shopper
        const favorite = await Favourites.findOne({
            where: {
                uid: currentUserId,
                shopperId: shopperId
            }
        });

        if (favorite) {
            // User has already favorited this shopper, so we unfavorite it
            await Favourites.destroy({
                where: {
                    uid: currentUserId,
                    shopperId: shopperId
                }
            });

            return res.status(200).json({
                success: true,
                message: 'Shopper unfavorited successfully.',
                data: null
            });
        } else {
            // User has not favorited this shopper, so we add it to favorites
            await Favourites.create({
                uid: currentUserId,
                shopperId: shopperId
            });

            return res.status(200).json({
                success: true,
                message: 'Shopper favorited successfully.',
                data: null
            });
        }
    } catch (error) {
        logger.error('Error toggling favorite:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to toggle favorite status.',
            data: null,
        });
    }
};






// Export the function to use it in your routes
module.exports = {
    getShoppers,
    getShoppersByID,
    getFavorites,
    addToFavorite

};
