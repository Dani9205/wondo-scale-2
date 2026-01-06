// routes/searchHistoryRoutes.js
const express = require('express');
const {
    addSearchHistory,
    deleteSearchHistory,
    deleteAllSearchHistory,
    getSearchHistory,
} = require('../controllers/SearchHistoryController');

const router = express.Router();

// Add search history
router.post('/add_search_search', addSearchHistory);

// Delete a single search history item
router.delete('/delete_single_search', deleteSearchHistory);

// Delete all search history items for a user
router.delete('/delete_all_search', deleteAllSearchHistory);

// Get all search history items for a user
router.post('/gethistory', getSearchHistory);

module.exports = router;
