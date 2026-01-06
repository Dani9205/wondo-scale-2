const express = require('express');
const {
    createCustomer,
    createPaymentIntent,
    makePayment,
} = require('../controllers/paymentController');

const multer = require('multer');
const upload = multer();

const router = express.Router();

router.post('/create-customer', upload.none(), createCustomer); // Create customer
router.post('/create-payment-intent', upload.none(), createPaymentIntent); // Create payment intent
router.post('/make-payment', upload.none(), makePayment); // Confirm payment

module.exports = router;
