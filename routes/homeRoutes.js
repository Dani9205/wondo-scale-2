// routes/userRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');

const { getShoppers, getShoppersByID, getFavorites, addToFavorite } = require('../controllers/homeController'); // Adjust the path

// Define the endpoint to get shoppers
router.post('/shoppers', getShoppers); // Pagination added by sabir page: 2, limit: 20
router.post('/shoppers_detail', getShoppersByID);
router.post('/get_fav', getFavorites); // Pagination added by sabir page: 2, limit: 20
router.post('/add_fav', addToFavorite);

module.exports = router;
