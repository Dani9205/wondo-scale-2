// const express = require('express');
// const router = express.Router();
// const multer = require('multer');
// const { 
//   createOffer, 
//   getAllOffers, 
//   getOfferById ,
//   updateOfferStatus,
//   deliverOrder,
//   acceptOffer,
//   completeOffer,
//   cancelOffer,
//   refundOffer
// } = require('../controllers/offerController');

// // Initialize Multer for handling form-data without files
// const upload = multer().none();

// // Create Offer
// router.post('/offers/create', upload, createOffer);

// // Get All Offers
// router.get('/offers', getAllOffers);

// // Get Offer by ID
// router.get('/offers/:id', getOfferById);

// // deliver Order
// router.post('/order/deliver', upload, deliverOrder);

// // Update Offer Status
// router.patch('/offers/:id/status', upload, updateOfferStatus);
// router.get('/offers/:id/accept', upload, acceptOffer);
// router.get('/offers/:id/complete', upload, completeOffer);
// router.patch('/offers/:id/cancel', upload, cancelOffer);
// router.get('/offers/:id/refund', upload, refundOffer);

// module.exports = router;
