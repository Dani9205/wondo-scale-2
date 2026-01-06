const Offer = require('../models/offers');
const User = require('../models/User');
const Review = require('../models/Review');
const Joi = require('joi');
const { Op } = require('sequelize');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const logger = require('../lib/logger');


function parseProductsOnce(offer) {
  if (offer._productsParsed) return offer._productsParsed;
  try {
    const raw = offer.products;
    const parsed = Array.isArray(raw) ? raw : JSON.parse(raw || '[]');
    offer._productsParsed = parsed;
    return parsed;
  } catch (e) {
    offer._productsParsed = [];
    return offer._productsParsed;
  }
}


class OfferController {
  constructor(io) {
    this.io = io; // Socket.IO instance
    this.initializeSocketEvents();
  }

  initializeSocketEvents() {
    this.io.on('connection', (socket) => {
      logger.info('User connected to Offer system with ID:', socket.id);

      // Join Room for a Specific Offer
      socket.on('offer:join', (offerId) => {
        logger.info(`User joined room for Offer ID: ${offerId}`);
        socket.join(`offer:${offerId}`);
      });

      socket.on('offer:fetchById', async (id, uid, callback) => {
        logger.info('Received payload:', { id, uid }); // Debug the incoming payload

        // Ensure id and uid are valid numbers
        if (typeof id !== 'number' || typeof uid !== 'number') {
          return callback?.({
            success: false,
            message: 'Invalid id or uid. Both must be numbers.',
          });
        }

        try {
          const offer = await Offer.findByPk(id);
          if (!offer) {
            logger.info('Offer not found for ID:', id); // Debug log
            return callback?.({ success: false, message: 'Offer not found' });
          }

          const user = await User.findOne({
            where: { id: uid },
            attributes: { exclude: ['password'] },
          });
          if (!user) {
            logger.info('User not found for UID:', uid); // Debug log
            return callback?.({ success: false, message: 'User not found' });
          }

          // Convert offer to plain object and parse products
          const readableOffer = {
            ...offer.toJSON(),
            products: parseProductsOnce(offer),
          };

          const data = { offer: readableOffer, user };
          logger.info('Fetched data:', data); // Debug log

          callback?.({ success: true, data });
        } catch (error) {
          logger.error('Error fetching offer or user:', error);
          callback?.({
            success: false,
            message: 'Failed to fetch offer or user data',
          });
        }
      });


      //   socket.on('offer:fetchByUserId', async (data, callback) => {
      //     // Destructure the currentUserId from the incoming data object
      //     const { currentUserId } = data;
      //     const userId = Number(currentUserId);
      //     if (!userId) {
      //         return callback?.({ success: false, message: 'Current User Id is required and must be a valid number.' });
      //     }

      //     try {
      //         const offers = await Offer.findAll({
      //             where: {
      //                 [Op.and]: [
      //                     {
      //                         [Op.or]: [
      //                             { uid: userId },
      //                             { shopperId: userId }
      //                         ],
      //                     },
      //                     {
      //                         status: { [Op.notIn]: ['pending', 'decline', 'withdraw'] },
      //                     },
      //                 ],
      //             },
      //         });

      //         if (!offers || offers.length === 0) {
      //             return callback?.({ success: false, message: 'No offers found' });
      //         }

      //         const offerData = await Promise.all(
      //             offers.map(async (offer) => {
      //                 let relatedUser;

      //                 if (offer.uid === userId) {
      //                     relatedUser = await User.findOne({
      //                         where: { id: offer.shopperId },
      //                         attributes: { exclude: ['password'] },
      //                     });
      //                 } else if (offer.shopperId === userId) {
      //                     relatedUser = await User.findOne({
      //                         where: { id: offer.uid },
      //                         attributes: { exclude: ['password'] },
      //                     });
      //                 }

      //                 return {
      //                     offer,
      //                     relatedUser,
      //                 };
      //             })
      //         );

      //         callback?.({ success: true, data: offerData });
      //     } catch (error) {
      //         logger.error('Error fetching offers or users:', error);
      //         callback?.({
      //             success: false,
      //             message: 'Failed to fetch offers or user data',
      //         });
      //     }
      // });
      socket.on('offer:fetchByUserId', async (data, callback) => {
        const { currentUserId } = data;
        const userId = Number(currentUserId);
        if (!userId) {
          return callback?.({ success: false, message: 'Current User Id is required and must be a valid number.' });
        }

        try {
          const offers = await Offer.findAll({
            where: {
              [Op.and]: [
                {
                  [Op.or]: [
                    { uid: userId },
                    { shopperId: userId }
                  ],
                },
                {
                  status: { [Op.notIn]: ['pending', 'decline', 'withdraw'] },
                },
              ],
            },
          });

          if (!offers || offers.length === 0) {
            return callback?.({ success: true, data: [], message: 'No offers found' });
          }

          const offerData = await Promise.all(
            offers.map(async (offer) => {
              let user;
              if (offer.uid === userId) {
                user = await User.findOne({
                  where: { id: offer.shopperId },
                  attributes: { exclude: ['password'] },
                });
              } else if (offer.shopperId === userId) {
                user = await User.findOne({
                  where: { id: offer.uid },
                  attributes: { exclude: ['password'] },
                });
              }

              return {
                offer: {
                  ...offer.toJSON(),
                  products: parseProductsOnce(offer),
                },
                user,
              };
            })
          );

          socket.join(`user:${userId}`);

          callback?.({ success: true, data: offerData });
        } catch (error) {
          logger.error('Error fetching offers or users:', error);
          callback?.({
            success: false,
            message: 'Failed to fetch offers or user data',
          });
        }
      });


      // socket.on('offer:updateStatus', async (data, callback) => {
      //     try {
      //         const validStatuses = ['withdraw', 'accept', 'decline', 'pending', 'completed'];
      //         if (!validStatuses.includes(data.status)) {
      //             return callback?.({ success: false, message: 'Invalid status value' });
      //         }

      //         // Find offer by ID
      //         const offer = await Offer.findByPk(data.id, {
      //             include: [
      //                 {
      //                     model: User,
      //                     as: 'user',
      //                     attributes: { exclude: ['password'] },
      //                 },
      //             ],
      //         });

      //         if (!offer) {
      //             return callback?.({ success: false, message: 'Offer not found' });
      //         }

      //         // If the status is 'accept', initiate payment
      //         if (data.status === 'accept') {
      //             try {
      //                 const { amount, paymentMethodId, customer_id } = data;

      //                 if (!amount || !paymentMethodId || !customer_id) {
      //                     return callback?.({
      //                         success: false,
      //                         message: 'Missing required fields: amount, paymentMethodId, or customer_id',
      //                     });
      //                 }

      //                 // Process Stripe Payment
      //                 const paymentIntent = await stripe.paymentIntents.create({
      //                     amount: Math.round(amount * 100), // Convert amount to cents
      //                     currency: 'usd',
      //                     payment_method: paymentMethodId,
      //                     customer: customer_id,
      //                     confirm: true,
      //                     return_url: 'https://your-frontend-app.com/payment-status', // Replace with your frontend URL
      //                 });

      //                 if (paymentIntent.status !== 'succeeded') {
      //                     return callback?.({
      //                         success: false,
      //                         message: 'Payment requires further action.',
      //                         next_action: paymentIntent.next_action,
      //                     });
      //                 }

      //                 logger.info('Payment successful:', paymentIntent.id);

      //                 // Mark offer as accept after successful payment
      //                 offer.status = 'accept';
      //                 await offer.save();

      //             } catch (error) {
      //                 logger.error('Stripe Payment Error:', error);
      //                 let errorMessage = 'Payment processing failed.';

      //                 if (error.type === 'StripeCardError') {
      //                     errorMessage = 'Card error: ' + error.message;
      //                 } else if (error.type === 'RateLimitError') {
      //                     errorMessage = 'Rate limit exceeded: ' + error.message;
      //                 } else if (error.type === 'StripeInvalidRequestError') {
      //                     errorMessage = 'Invalid request: ' + error.message;
      //                 } else if (error.type === 'StripeAuthenticationError') {
      //                     errorMessage = 'Authentication failure: ' + error.message;
      //                 } else if (error.type === 'StripeAPIError') {
      //                     errorMessage = 'Stripe API error: ' + error.message;
      //                 } else if (error.type === 'StripeConnectionError') {
      //                     errorMessage = 'API connection error: ' + error.message;
      //                 }

      //                 return callback?.({
      //                     success: false,
      //                     message: errorMessage,
      //                 });
      //             }
      //         } else {
      //             // If not completed, simply update the status
      //             offer.status = data.status;
      //             await offer.save();
      //         }

      //         // Emit the updated offer to all clients in the specific offer room
      //         this.io.to(`offer:${data.id}`).emit('offer:updated', offer);

      //         callback?.({ success: true, data: offer });

      //     } catch (error) {
      //         logger.error('Error updating offer status:', error);
      //         callback?.({ success: false, message: 'Failed to update offer status' });
      //     }
      // });
      //     socket.on('offer:updateStatus', async (data, callback) => {
      //       try {
      //           const validStatuses = ['withdraw', 'accept', 'decline', 'pending', 'completed'];
      //           if (!validStatuses.includes(data.status)) {
      //               return callback?.({ success: false, message: 'Invalid status value' });
      //           }

      //           // Find offer by ID
      //           const offer = await Offer.findByPk(data.id, {
      //               include: [
      //                   {
      //                       model: User,
      //                       as: 'user',
      //                       attributes: { exclude: ['password'] },
      //                   },
      //               ],
      //           });

      //           if (!offer) {
      //               return callback?.({ success: false, message: 'Offer not found' });
      //           }

      //           // If the status is 'accept', initiate payment
      //           if (data.status === 'accept') {
      //               try {
      //                   const { amount, paymentMethodId, customer_id } = data;

      //                   if (!amount || !paymentMethodId || !customer_id) {
      //                       return callback?.({
      //                           success: false,
      //                           message: 'Missing required fields: amount, paymentMethodId, or customer_id',
      //                       });
      //                   }

      //                   // Process Stripe Payment
      //                   const paymentIntent = await stripe.paymentIntents.create({
      //                       amount: Math.round(amount * 100), // Convert amount to cents
      //                       currency: 'usd',
      //                       payment_method: paymentMethodId,
      //                       customer: customer_id,
      //                       confirm: true,
      //                       return_url: 'https://your-frontend-app.com/payment-status',
      //                   });

      //                   if (paymentIntent.status !== 'succeeded') {
      //                       return callback?.({
      //                           success: false,
      //                           message: 'Payment requires further action.',
      //                           next_action: paymentIntent.next_action,
      //                       });
      //                   }

      //                   logger.info('Payment successful:', paymentIntent.id);

      //                   // Mark offer as accept after successful payment
      //                   offer.status = 'accept';
      //                   await offer.save();

      //               } catch (error) {
      //                   logger.error('Stripe Payment Error:', error);
      //                   let errorMessage = 'Payment processing failed.';
      //                   if (error.type === 'StripeCardError') {
      //                       errorMessage = 'Card error: ' + error.message;
      //                   } else if (error.type === 'RateLimitError') {
      //                       errorMessage = 'Rate limit exceeded: ' + error.message;
      //                   } else if (error.type === 'StripeInvalidRequestError') {
      //                       errorMessage = 'Invalid request: ' + error.message;
      //                   } else if (error.type === 'StripeAuthenticationError') {
      //                       errorMessage = 'Authentication failure: ' + error.message;
      //                   } else if (error.type === 'StripeAPIError') {
      //                       errorMessage = 'Stripe API error: ' + error.message;
      //                   } else if (error.type === 'StripeConnectionError') {
      //                       errorMessage = 'API connection error: ' + error.message;
      //                   }
      //                   return callback?.({ success: false, message: errorMessage });
      //               }
      //           } else {
      //               // If not accept, simply update the status
      //               offer.status = data.status;
      //               await offer.save();
      //           }

      //           // Emit the updated offer to the specific offer room
      //           this.io.to(`offer:${data.id}`).emit('offer:updated', offer);

      //           // Emit to both users' rooms (uid and shopperId) for real-time updates
      //           this.io.to(`user:${offer.uid}`).emit('offer:updatedForUser', {
      //               offer,
      //               user: offer.shopperId === offer.uid ? null : await User.findOne({
      //                   where: { id: offer.shopperId },
      //                   attributes: { exclude: ['password'] },
      //               }),
      //           });
      //           this.io.to(`user:${offer.shopperId}`).emit('offer:updatedForUser', {
      //               offer,
      //               user: offer.uid === offer.shopperId ? null : await User.findOne({
      //                   where: { id: offer.uid },
      //                   attributes: { exclude: ['password'] },
      //               }),
      //           });

      //           callback?.({ success: true, data: offer });

      //       } catch (error) {
      //           logger.error('Error updating offer status:', error);
      //           callback?.({ success: false, message: 'Failed to update offer status' });
      //       }
      //   });



      socket.on('offer:updateStatus', async (data, callback) => {
        try {
          const validStatuses = ['withdraw', 'accepted', 'decline', 'pending', 'completed', 'refunded', 'delivered', 'cancelled'];
          if (!validStatuses.includes(data.status)) {
            return callback?.({ success: false, message: 'Invalid status value' });
          }

          // Find offer by ID
          const offer = await Offer.findByPk(data.id, {
            include: [
              {
                model: User,
                as: 'user',
                attributes: { exclude: ['password'] },
              },
            ],
          });

          if (!offer) {
            return callback?.({ success: false, message: 'Offer not found' });
          }

          // Update status and corresponding date based on the new status
          const currentDate = new Date();
          switch (data.status) {
            case 'accepted':
              if (offer.status !== 'accepted') {
                offer.status = 'accepted';
                offer.acceptedDate = currentDate;
                // payment handling...
                try {
                  const { amount, paymentMethodId, customer_id } = data;

                  if (!amount || !paymentMethodId || !customer_id) {
                    return callback?.({
                      success: false,
                      message: 'Missing required fields: amount, paymentMethodId, or customer_id',
                    });
                  }

                  const paymentIntent = await stripe.paymentIntents.create({
                    amount: Math.round(amount * 100), // Convert to cents
                    currency: 'usd',
                    payment_method: paymentMethodId,
                    customer: customer_id,
                    confirm: true,
                    return_url: 'https://your-frontend-app.com/payment-status',
                  });

                  if (paymentIntent.status !== 'succeeded') {
                    return callback?.({
                      success: false,
                      message: 'Payment requires further action.',
                      next_action: paymentIntent.next_action,
                    });
                  }

                  logger.info('Payment successful:', paymentIntent.id);
                } catch (error) {
                  logger.error('Stripe Payment Error:', error);
                  let errorMessage = 'Payment processing failed.';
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
                  return callback?.({ success: false, message: errorMessage });
                }
              }
              break;
            case 'completed':
              offer.status = 'completed';
              offer.completedDate = currentDate;
              break;
            case 'refunded':
              offer.status = 'refunded';
              offer.refundDate = currentDate;
              break;
            case 'delivered':
              offer.status = 'delivered';
              offer.deliveredDate = currentDate;
              break;
            case 'cancelled':
              offer.status = 'cancelled';
              offer.cancelledDate = currentDate;
              offer.cancelReason = data.cancelReason || 'Status updated to cancelled'; // Optional: require cancelReason
              break;
            case 'withdraw':
            case 'decline':
            case 'pending':
              offer.status = data.status; // No specific date for these statuses
              break;
            default:
              return callback?.({ success: false, message: 'Unexpected status value' });
          }

          // Save the updated offer
          await offer.save();

          // Emit the updated offer to the specific offer room
          this.io.to(`offer:${data.id}`).emit('offer:updated', offer.toJSON());

          // Emit to both users' rooms (uid and shopperId) for real-time updates
          const uidUser = offer.shopperId === offer.uid ? null : await User.findOne({
            where: { id: offer.shopperId },
            attributes: { exclude: ['password'] },
          });
          this.io.to(`user:${offer.uid}`).emit('offer:updatedForUser', {
            offer: offer.toJSON(),
            user: uidUser ? uidUser.toJSON() : null,
          });

          const shopperUser = offer.uid === offer.shopperId ? null : await User.findOne({
            where: { id: offer.uid },
            attributes: { exclude: ['password'] },
          });
          this.io.to(`user:${offer.shopperId}`).emit('offer:updatedForUser', {
            offer: offer.toJSON(),
            user: shopperUser ? shopperUser.toJSON() : null,
          });

          callback?.({ success: true, data: offer.toJSON() });
        } catch (error) {
          logger.error('Error updating offer status:', error);
          callback?.({ success: false, message: 'Failed to update offer status' });
        }
      });


      // old working fine.
      // // Update Offer Status
      // socket.on('offer:updateStatus', async (data, callback) => {
      //     try {
      //         const validStatuses = ['withdraw', 'accept', 'decline', 'pending'];
      //         if (!validStatuses.includes(data.status)) {
      //             return callback?.({ success: false, message: 'Invalid status value' });
      //         }

      //         const offer = await Offer.findByPk(data.id);
      //         if (!offer) {
      //             return callback?.({ success: false, message: 'Offer not found' });
      //         }

      //         offer.status = data.status;
      //         await offer.save();

      //         // Fetch updated offer with related data
      //         const updatedOffer = await Offer.findByPk(data.id, {
      //             include: [
      //                 {
      //                     model: User,
      //                     as: 'user',
      //                     attributes: { exclude: ['password'] },
      //                 },
      //             ],
      //         });

      //         // Emit updated offer to all clients in the specific offer room
      //         this.io.to(`offer:${data.id}`).emit('offer:updated', updatedOffer);

      //         callback?.({ success: true, data: updatedOffer });
      //     } catch (error) {
      //         logger.error('Error updating offer status:', error);
      //         callback?.({ success: false, message: 'Failed to update offer status' });
      //     }
      // });
      // Sabir below code
      // socket.on('offer:updateStatus', async (data, callback) => {
      //     try {
      //         const validStatuses = ['withdraw', 'accept', 'decline', 'pending'];
      //         if (!validStatuses.includes(data.status)) {
      //             return callback?.({ success: false, message: 'Invalid status value' });
      //         }

      //         const offer = await Offer.findByPk(data.id);
      //         if (!offer) {
      //             return callback?.({ success: false, message: 'Offer not found' });
      //         }

      //         offer.status = data.status;
      //         await offer.save();

      //         // Fetch updated offer with related user data
      //         const updatedOffer = await Offer.findByPk(data.id, {
      //             include: [
      //                 {
      //                     model: User,
      //                     as: 'user',
      //                     attributes: { exclude: ['password'] },
      //                 },
      //             ],
      //         });

      //         if (!updatedOffer) {
      //             return callback?.({ success: false, message: 'Failed to fetch updated offer data' });
      //         }

      //         // Restructure the response
      //         const response = {
      //             data: {
      //                 offer: {
      //                     id: updatedOffer.id,
      //                     status: updatedOffer.status,
      //                     acceptedDate: updatedOffer.acceptedDate,
      //                     cancelReason: updatedOffer.cancelReason,
      //                     cancelledDate: updatedOffer.cancelledDate,
      //                     completedDate: updatedOffer.completedDate,
      //                     createdAt: updatedOffer.createdAt,
      //                     deletedAt: updatedOffer.deletedAt,
      //                     deliveredDate: updatedOffer.deliveredDate,
      //                     deliveryDate: updatedOffer.deliveryDate,
      //                     deliveryFile: updatedOffer.deliveryFile,
      //                     deliveryLocation: updatedOffer.deliveryLocation,
      //                     deliveryTime: updatedOffer.deliveryTime,
      //                     description: updatedOffer.description,
      //                     lat: updatedOffer.lat,
      //                     lng: updatedOffer.lng,
      //                     notes: updatedOffer.notes,
      //                     price: updatedOffer.price,
      //                     productName: updatedOffer.productName,
      //                     refundDate: updatedOffer.refundDate,
      //                     shopperId: updatedOffer.shopperId,
      //                     type: updatedOffer.type,
      //                     uid: updatedOffer.uid,
      //                     updatedAt: updatedOffer.updatedAt,
      //                 },
      //                 user: updatedOffer.user,
      //             },
      //             success: true,
      //         };

      //         // Emit updated offer to all clients in the specific offer room
      //         this.io.to(`offer:${data.id}`).emit('offer:updated', response.data);

      //         callback?.(response);
      //     } catch (error) {
      //         logger.error('Error updating offer status:', error);
      //         callback?.({ success: false, message: 'Failed to update offer status' });
      //     }
      // });

      // Create Offer
      socket.on('offerCreate', async (data, callback) => {
        try {
          // Validate input data using Joi
          const offerSchema = Joi.object({
            uid: Joi.number().required(),
            shopperId: Joi.number().required(),
            products: Joi.array().items(
              Joi.object({
                name: Joi.string().required(),
                quantity: Joi.number().required(),
                totalPrice: Joi.number().required(),
                itemWeight: Joi.number().required()
              })
            ).required(),
            deliveryDate: Joi.string().required(),
            deliveryTime: Joi.string().required(),
            price: Joi.number().required(),
            deliveryLocation: Joi.string().required(),
            description: Joi.string().optional(),
            status: Joi.string().valid('pending', 'completed', 'cancelled').optional(),
            lat: Joi.number().required(),
            lng: Joi.number().required(),
          });

          const { error } = offerSchema.validate(data);
          if (error) {
            return callback?.({ success: false, message: error.details[0].message });
          }

          // Create the offer in the database
          const offer = await Offer.create({
            uid: data.uid,
            shopperId: data.shopperId,
            products: JSON.stringify(data.products), // client side will give like this= products: [ { name: "Product A", quantity: 2, totalPrice: 200 }, { name: "Product B", quantity: 1, totalPrice: 100 }]
            deliveryDate: data.deliveryDate,
            deliveryTime: data.deliveryTime,
            price: data.price,
            deliveryLocation: data.deliveryLocation,
            description: data.description || '',
            status: data.status || 'pending',
            type: 'offer',
            lat: data.lat || null,
            lng: data.lng || null,
            cancelReason: '', // default empty string
          });

          // Emit the created offer to all connected clients
          this.io.emit('offerCreated', offer);
          this.io.emit('offer:fetchAll', offer);
          // Respond to the sender with success
          // Prepare a developer-friendly response
          const readableOffer = {
            ...offer.toJSON(),
            products: parseProductsOnce(offer),
          };


          // Send callback to client
          return callback?.({
            success: true,
            message: 'Offer created successfully',
            data: readableOffer
          });

        } catch (error) {
          logger.error('Error creating offer:', error);

          // Respond to the sender with failure
          return callback?.({ success: false, message: 'Failed to create offer' });
        }
      });


      // // Get All Offers
      // socket.on('offer:fetchAll', async (callback) => {
      //   try {
      //     const offers = await Offer.findAll();
      //     if (callback) callback({ success: true, data: offers });
      //   } catch (error) {
      //     logger.error('Error fetching offers:', error);
      //     if (callback) callback({ success: false, message: 'Failed to fetch offers' });
      //   }
      // });

      // // Get Offer by ID
      // socket.on('offer:fetchById', async (id, callback) => {
      //   try {
      //     const offer = await Offer.findByPk(id, {
      //       include: [
      //         {
      //           model: User,
      //           as: 'user',
      //           attributes: { exclude: ['password'] },
      //           include: [
      //             {
      //               model: Review,
      //               as: 'reviews',
      //               attributes: ['id', 'rating', 'feedback', 'createdAt'],
      //             },
      //           ],
      //         },
      //       ],
      //     });

      //     if (!offer) {
      //       return callback({ success: false, message: 'Offer not found' });
      //     }

      //     callback({ success: true, data: offer });
      //   } catch (error) {
      //     logger.error('Error fetching offer:', error);
      //     callback({ success: false, message: 'Failed to fetch offer' });
      //   }
      // });

      // // Update Offer Status
      // socket.on('offer:updateStatus', async (data, callback) => {
      //   try {
      //     const validStatuses = ['withdraw', 'accept', 'decline', 'pending'];
      //     if (!validStatuses.includes(data.status)) {
      //       return callback({ success: false, message: 'Invalid status value' });
      //     }

      //     const offer = await Offer.findByPk(data.id);
      //     if (!offer) {
      //       return callback({ success: false, message: 'Offer not found' });
      //     }

      //     offer.status = data.status;
      //     await offer.save();

      //     this.io.emit('offer:updated', offer);
      //     callback({ success: true, data: offer });
      //   } catch (error) {
      //     logger.error('Error updating offer status:', error);
      //     callback({ success: false, message: 'Failed to update offer status' });
      //   }
      // });

      // Deliver Order
      //   socket.on('order:deliver', async (data, callback) => {
      //     try {
      //       const deliverOrderSchema = Joi.object({
      //         id: Joi.number().required(),
      //         notes: Joi.string().required(),
      //         deliveryFile: Joi.string().required(),
      //       });

      //       const { error, value } = deliverOrderSchema.validate(data);
      //       if (error) {
      //         return callback({ success: false, message: error.details[0].message });
      //       }

      //       const offer = await Offer.findByPk(value.id);
      //       if (!offer) {
      //         return callback({ success: false, message: 'Offer not found' });
      //       }

      //       offer.notes = value.notes;
      //       offer.deliveryFile = value.deliveryFile;
      //       offer.deliveredDate = new Date();
      //       await offer.save();

      //       this.io.emit('order:delivered', offer);
      //       callback({ success: true, data: offer });
      //     } catch (error) {
      //       logger.error('Error delivering order:', error);
      //       callback({ success: false, message: 'Failed to deliver order' });
      //     }
      //   });//
      socket.on('order:deliver', async (data, callback) => {
        try {
          // Validate incoming data
          const deliverOrderSchema = Joi.object({
            id: Joi.number().required(),
            notes: Joi.string().required(),
            deliveryFile: Joi.string().required(),
            shopLat: Joi.number().required(),
            shopLng: Joi.number().required(),
            shopAddress: Joi.string().required(),
          });

          const { error, value } = deliverOrderSchema.validate(data);
          if (error) {
            return callback?.({ success: false, message: error.details[0].message });
          }

          // Fetch offer
          const offer = await Offer.findByPk(value.id, {
            include: [{ model: User, as: 'user', attributes: { exclude: ['password'] } }],
          });

          if (!offer) {
            return callback?.({ success: false, message: 'Offer not found' });
          }

          // Update offer fields
          offer.notes = value.notes;
          offer.deliveryFile = value.deliveryFile;
          offer.shopLat = value.shopLat;
          offer.shopLng = value.shopLng;
          offer.shopAddress = value.shopAddress;
          offer.status = 'delivered';
          offer.deliveredDate = new Date();
          await offer.save();

          // Prepare parsed offer with readable products
          const updatedOffer = {
            ...offer.toJSON(),
            products: parseProductsOnce(offer),
          };

          // Fetch related users
          const uidUser = offer.shopperId === offer.uid ? null : await User.findOne({
            where: { id: offer.shopperId },
            attributes: { exclude: ['password'] },
          });

          const shopperUser = offer.uid === offer.shopperId ? null : await User.findOne({
            where: { id: offer.uid },
            attributes: { exclude: ['password'] },
          });

          const fetchByIdDataUid = {
            success: true,
            data: {
              offer: updatedOffer,
              user: await User.findOne({ where: { id: offer.uid }, attributes: { exclude: ['password'] } }),
            },
          };

          const fetchByIdDataShopper = {
            success: true,
            data: {
              offer: updatedOffer,
              user: await User.findOne({ where: { id: offer.shopperId }, attributes: { exclude: ['password'] } }),
            },
          };

          // Emit real-time updates
          this.io.to(`offer:${value.id}`).emit('offer:updated', updatedOffer);
          this.io.to(`user:${offer.uid}`).emit('offer:updatedForUser', { offer: updatedOffer, user: uidUser });
          this.io.to(`user:${offer.shopperId}`).emit('offer:updatedForUser', { offer: updatedOffer, user: shopperUser });
          this.io.to(`user:${offer.uid}`).emit('offer:fetchById', fetchByIdDataUid);
          this.io.to(`user:${offer.shopperId}`).emit('offer:fetchById', fetchByIdDataShopper);

          // Callback response for Postman/testing
          callback?.({
            success: true,
            data: {
              offer: updatedOffer,
              events: {
                'offer:updated': updatedOffer,
                'offer:updatedForUser_uid': { offer: updatedOffer, user: uidUser },
                'offer:updatedForUser_shopper': { offer: updatedOffer, user: shopperUser },
                'offer:fetchById_uid': fetchByIdDataUid,
                'offer:fetchById_shopper': fetchByIdDataShopper,
              },
            },
          });

        } catch (error) {
          logger.error('Error delivering order:', error);
          callback?.({ success: false, message: 'Failed to deliver order' });
        }
      });


      // Accept Offer
      socket.on('offer:accept', async (data, callback) => {
        try {
          logger.info('Received data for offer:accept:', data);

          let id;

          // If the data is an object with an "id" property
          if (typeof data === 'object' && data !== null && data.id !== undefined) {
            id = Number(data.id);
          }
          // If the data is a number or a numeric string
          else if (typeof data === 'number' || (typeof data === 'string' && !isNaN(data))) {
            id = Number(data);
          }
          // If the data is an array (e.g., from Postman as a JSON array)
          else if (Array.isArray(data)) {
            // Check if the array is of the form [eventName, id] or just [id]
            if (data.length >= 2) {
              id = Number(data[1]);
            } else if (data.length === 1) {
              id = Number(data[0]);
            }
          }

          if (!id || isNaN(id)) {
            return callback({ success: false, message: 'Id is required and must be a valid number.' });
          }

          const offer = await Offer.findByPk(id);
          if (!offer) {
            return callback({ success: false, message: 'Offer not found' });
          }

          offer.status = 'accepted';
          offer.type = 'booking';
          offer.acceptedDate = new Date();
          await offer.save();

          // Emit the updated offer to all connected clients
          this.io.emit('offer:accepted', offer);

          callback({ success: true, data: offer });
        } catch (error) {
          logger.error('Error accepting offer:', error);
          callback({ success: false, message: 'Failed to accept offer' });
        }
      });

      // Complete Offer
      socket.on('offer:complete', async (data, callback) => {
        try {
          // Extract offer ID from various possible payload formats:
          let id;
          if (typeof data === 'object' && data !== null && data.id !== undefined) {
            id = Number(data.id);
          } else if (typeof data === 'number' || (typeof data === 'string' && !isNaN(data))) {
            id = Number(data);
          } else if (Array.isArray(data)) {
            // If array is sent, e.g. ["offer:complete", 1]
            if (data.length >= 2) {
              id = Number(data[1]);
            } else if (data.length === 1) {
              id = Number(data[0]);
            }
          }
          if (!id || isNaN(id)) {
            return callback({ success: false, message: 'Id is required and must be a valid number.' });
          }

          const offer = await Offer.findByPk(id);
          if (!offer) {
            return callback({ success: false, message: 'Offer not found' });
          }

          offer.status = 'completed';
          offer.completedDate = new Date();
          await offer.save();

          this.io.emit('offer:completed', offer);
          callback({ success: true, data: offer });
        } catch (error) {
          logger.error('Error completing offer:', error);
          callback({ success: false, message: 'Failed to complete offer' });
        }
      });

      //   // Cancel Offer
      //   socket.on('offer:cancel', async (data, callback) => {
      //     try {
      //       const offer = await Offer.findByPk(data.id);
      //       if (!offer) {
      //         return callback({ success: false, message: 'Offer not found' });
      //       }

      //       offer.status = 'cancelled';
      //       offer.cancelledDate = new Date();
      //       offer.cancelReason = data.cancelReason;
      //       await offer.save();

      //       this.io.emit('offer:cancelled', offer);
      //       callback({ success: true, data: offer });
      //     } catch (error) {
      //       logger.error('Error cancelling offer:', error);
      //       callback({ success: false, message: 'Failed to cancel offer' });
      //     }
      //   });


      // Cancel Offer
      socket.on('offer:cancel', async (data, callback) => {
        logger.info('Received offer:cancel event with data:', data);
        try {
          const offer = await Offer.findByPk(data.id);
          logger.info('Offer found:', offer ? offer.toJSON() : 'Not found');

          if (!offer) {
            logger.info('Offer not found for ID:', data.id);
            return callback({ success: false, message: 'Offer not found' });
          }

          // Prevent re-cancelling an already cancelled offer
          if (offer.status === 'cancelled') {
            logger.info('Offer already cancelled:', offer.toJSON());
            return callback({ success: false, message: 'Offer is already cancelled' });
          }

          if (!data.cancelReason) {
            logger.info('Cancel reason missing');
            return callback({ success: false, message: 'Cancel Reason is required.' });
          }

          // Update offer status
          offer.status = 'cancelled';
          offer.cancelledDate = new Date();
          offer.cancelReason = data.cancelReason;
          await offer.save();
          logger.info('Offer updated to cancelled:', offer.toJSON());

          // Emit offer:updated to the offer-specific room (confirmed working)
          this.io.to(`offer:${data.id}`).emit('offer:updated', offer.toJSON());
          logger.info(`Emitted offer:updated to offer:${data.id}`);

          // Prepare data for offer:updatedForUser (from previous version)
          const uidUser = offer.shopperId === offer.uid ? null : await User.findOne({
            where: { id: offer.shopperId },
            attributes: { exclude: ['password'] },
          }).then(user => user ? user.toJSON() : null);
          const updatedForUserUid = { offer: offer.toJSON(), user: uidUser };
          logger.info('Data for uid (updatedForUserUid):', updatedForUserUid);

          const shopperUser = offer.uid === offer.shopperId ? null : await User.findOne({
            where: { id: offer.uid },
            attributes: { exclude: ['password'] },
          }).then(user => user ? user.toJSON() : null);
          const updatedForUserShopper = { offer: offer.toJSON(), user: shopperUser };
          logger.info('Data for shopper (updatedForUserShopper):', updatedForUserShopper);

          // Prepare data for offer:fetchById (confirmed working)
          const fetchByIdDataUid = {
            success: true,
            data: {
              offer: offer.toJSON(),
              user: await User.findOne({
                where: { id: offer.uid },
                attributes: { exclude: ['password'] },
              }).then(user => user ? user.toJSON() : null),
            },
          };
          logger.info('Fetch by ID data for uid:', fetchByIdDataUid);

          const fetchByIdDataShopper = {
            success: true,
            data: {
              offer: offer.toJSON(),
              user: await User.findOne({
                where: { id: offer.shopperId },
                attributes: { exclude: ['password'] },
              }).then(user => user ? user.toJSON() : null),
            },
          };
          logger.info('Fetch by ID data for shopper:', fetchByIdDataShopper);

          // Log room membership for debugging
          logger.info('Rooms for uid:', this.io.sockets.adapter.rooms.get(`user:${offer.uid}`));
          logger.info('Rooms for shopper:', this.io.sockets.adapter.rooms.get(`user:${offer.shopperId}`));

          // Emit offer:updatedForUser to user rooms (from previous version)
          this.io.to(`user:${offer.uid}`).emit('offer:updatedForUser', updatedForUserUid);
          logger.info(`Emitted offer:updatedForUser to user:${offer.uid}`);

          this.io.to(`user:${offer.shopperId}`).emit('offer:updatedForUser', updatedForUserShopper);
          logger.info(`Emitted offer:updatedForUser to user:${offer.shopperId}`);

          // Emit offer:fetchById to user rooms (confirmed working)
          this.io.to(`user:${offer.uid}`).emit('offer:fetchById', fetchByIdDataUid);
          logger.info(`Emitted offer:fetchById to user:${offer.uid}`);

          this.io.to(`user:${offer.shopperId}`).emit('offer:fetchById', fetchByIdDataShopper);
          logger.info(`Emitted offer:fetchById to user:${offer.shopperId}`);

          // Broadcast cancellation to all clients
          this.io.emit('offer:cancelled', offer.toJSON());
          logger.info('Broadcasted offer:cancelled to all clients');

          callback({ success: true, data: offer.toJSON() });
          logger.info('Sent callback response:', { success: true, data: offer.toJSON() });
        } catch (error) {
          logger.error('Error cancelling offer:', error);
          callback({ success: false, message: 'Failed to cancel offer' });
          logger.info('Sent error callback response:', { success: false, message: 'Failed to cancel offer' });
        }
      });

      // Refund Offer
      socket.on('offer:refund', async (data, callback) => {
        try {
          // Extract the offer ID from various possible formats
          let id;
          if (typeof data === 'object' && data !== null && data.id !== undefined) {
            id = Number(data.id);
          } else if (typeof data === 'number' || (typeof data === 'string' && !isNaN(data))) {
            id = Number(data);
          } else if (Array.isArray(data)) {
            // If array is sent (e.g., ["offer:refund", 1])
            if (data.length >= 2) {
              id = Number(data[1]);
            } else if (data.length === 1) {
              id = Number(data[0]);
            }
          }

          if (!id || isNaN(id)) {
            return callback({ success: false, message: 'Id is required and must be a valid number.' });
          }

          // Look up the offer using the extracted id
          const offer = await Offer.findByPk(id);
          if (!offer) {
            return callback({ success: false, message: 'Offer not found' });
          }

          // Update offer status and refund date
          offer.status = 'refunded';
          offer.refundDate = new Date();
          await offer.save();

          // Emit updated offer to all connected clients
          this.io.emit('offer:refunded', offer);
          callback({ success: true, data: offer });
        } catch (error) {
          logger.error('Error refunding offer:', error);
          callback({ success: false, message: 'Failed to refund offer' });
        }
      });

      socket.on('disconnect', () => {
        logger.info('User disconnected from Offer system:', socket.id);
      });
    });
  }
}

module.exports = OfferController;
