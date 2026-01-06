// authMiddleware.js
const verifyHeaders = (req, res, next) => {
    const contentType = req.get('Content-Type');
    const secretKey = req.get('Secret-Key');

    // Uncomment this block if you want to enforce Content-Type check
    // if (contentType !== 'application/json') {
    //     return res.status(401).json({
    //         message: 'Unauthorized: Content-Type must be application/json'
    //     });
    // }

    // Check secret key
    if (secretKey !== '12345sbt') {
        return res.status(401).json({
            message: 'Unauthorized: Invalid Secret-Key'
        });
    }

    // Move to the next middleware or route handler
    next();
};

module.exports = verifyHeaders; // Export the function directly
