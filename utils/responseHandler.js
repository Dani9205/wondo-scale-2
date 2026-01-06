// A utility function to handle all API responses
const apiResponse = (res, success, message, data = null, statusCode = 200) => {
    res.status(statusCode).json({
      success: success,
      message: message,
      data: data,
    });
  };
  
  module.exports = apiResponse;
  