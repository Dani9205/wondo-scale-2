// controllers/searchHistoryController.js
const SearchHistory = require('../models/SearchHistory');
const logger = require('../lib/logger');

// Add a new search history
const addSearchHistory = async (req, res) => {
    try {
        const { uid, keyword } = req.body;

        if (!uid || !keyword) {
            return res.status(400).json({
                success: false,
                message: 'UID and keyword are required.',
                data: null,
            });
        }

        // Check if the keyword already exists for the given uid
        const existingEntry = await SearchHistory.findOne({
            where: { uid, keyword }
        });

        if (existingEntry) {
            // If the entry exists, update its 'updatedAt' field to replace it
            existingEntry.updatedAt = new Date();
            await existingEntry.save(); // Save the updated entry

            return res.status(200).json({
                success: true,
                message: 'Search history updated successfully.',
                data: { history: existingEntry, }
            });
        }

        // If the keyword does not exist, create a new entry
        const newSearchHistory = await SearchHistory.create({ uid, keyword });

        return res.status(201).json({
            success: true,
            message: 'Search history added successfully.',
            data: { history: newSearchHistory, }
        });
    } catch (error) {
        logger.error('Error adding search history:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to add search history.',
            data: null,
        });
    }
};

// Delete a single search history item
const deleteSearchHistory = async (req, res) => {
    try {
        const { id } = req.body;

        // Check if ID is provided
        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'ID is required.',
                data: null,
            });
        }

        // Delete the search history item by ID
        const deleted = await SearchHistory.destroy({ where: { id } });

        // If no item was found and deleted, return a 404
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: 'Search history item not found.',
                data: null,
            });
        }

        // Success response
        return res.status(200).json({
            success: true,
            message: 'Search history item deleted successfully.',
            data: null,
        });
    } catch (error) {
        logger.error('Error deleting search history:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete search history.',
            data: null,
        });
    }
};


// Delete all search history items for a user
const deleteAllSearchHistory = async (req, res) => {
    try {
        const { uid } = req.query;

        // Validate input
        if (!uid) {
            return res.status(400).json({
                success: false,
                message: 'UID is required.',
                data: null,
            });
        }

        await SearchHistory.destroy({ where: { uid } });
        return res.status(200).json({
            success: true,
            message: 'All search history items deleted successfully.',
            data: null,
        });
    } catch (error) {
        logger.error('Error deleting all search history:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete all search history.',
            data: null,
        });
    }
};

// Get all search history items for a user
const getSearchHistory = async (req, res) => {
    try {
        const { uid } = req.body;

        // Validate input
        if (!uid) {
            return res.status(400).json({
                success: false,
                message: 'UID is required.',
                data: null,
            });
        }
        const searchHistory = await SearchHistory.findAll({ where: { uid }, order: [['createdAt', 'DESC']], });
        return res.status(200).json({
            success: true,
            message: 'Search history retrieved successfully.',
            data: { history: searchHistory, }
        });
    } catch (error) {
        logger.error('Error fetching search history:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve search history.',
            data: null,
        });
    }
};

module.exports = {
    addSearchHistory,
    deleteSearchHistory,
    deleteAllSearchHistory,
    getSearchHistory,
};
