let io; // Define an uninitialized variable for the Socket.IO instance

function initSocket(server) {
  const { Server } = require('socket.io');
  io = new Server(server, {
    cors: {
      origin: '*', // Allow requests from any origin (adjust for production)
      methods: ['GET', 'POST', 'PATCH'], // Allowed methods
    },
  });

  io.on('connection', (socket) => {
    logger.info('A client connected:', socket.id);

    socket.on('disconnect', () => {
      logger.info('Client disconnected:', socket.id);
    });
  });

  return io;
}

function getIO() {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
}

module.exports = { initSocket, getIO };
