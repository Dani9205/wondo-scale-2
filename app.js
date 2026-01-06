require('dotenv').config();
require('express-async-errors');
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const morgan = require('morgan');
// const requestId = require('express-request-id').default;
const logger = require('./lib/logger');

const sequelize = require('./config/db');
require('./models/association');
 
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;

const dpRoute = require('./routes/dpRoutes');
const profileRoute = require('./routes/profileRoutes');
const authRouter = require('./routes/authRoutes');
const homeRoute = require('./routes/homeRoutes');
const searchHistoryRoutes = require('./routes/searchHistoryRoutes');
const ChatController = require('./controllers/ChatController');
const OfferController = require('./controllers/offerController');
const fileRoutes = require('./routes/FileRoute');
const uploadRoutes = require('./routes/uploadRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const walletRoutes = require('./routes/walletRoutes');
const appSettingsRoutes = require('./routes/appSettingsRoutes');

const app = express();
app.set('trust proxy', 1); // 👈 MUST
// app.use(requestId);
morgan.token('id', req => req.id || '-');
app.use(morgan(':id :method :url :status :res[content-length] - :response-time ms', {
  stream: { write: msg => logger.info(msg.trim()) }
}));

app.use(express.json());
app.use(cors());

const softLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: (req, res) => ipKeyGenerator(req, res),
  standardHeaders: true,
  legacyHeaders: false,
});

// Routes
app.use('/api/payment', softLimiter, paymentRoutes);
app.use('/api/wallet', softLimiter, walletRoutes);

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/uploads', express.static(path.join(__dirname, 'uploads')));

// Create HTTP + Socket.IO
const server = http.createServer(app);
const io = socketIo(server, {
  transports: ['websocket', 'polling'],
  cors: { origin: "*", methods: ["GET", "POST"] },
});
new ChatController(io);
/* ============================================
     STEP-3: ADD REDIS ADAPTER (THIS BLOCK)
=============================================== */
// const { createAdapter } = require("@socket.io/redis-adapter");
// const { createClient } = require("redis");

// // Initialize Redis adapter BEFORE any socket event handlers
// async function initializeSocketIO() {
//   const pubClient = createClient({
//     url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
//     socket: {
//       reconnectStrategy: (retries) => {
//         if (retries > 10) {
//           console.log("Too many retries on Redis. Connection terminated");
//           return new Error("Too many retries");
//         }
//         return Math.min(retries * 100, 3000);
//       }
//     }
//   });

//   const subClient = pubClient.duplicate();

//   await pubClient.connect();
//   await subClient.connect();

//   io.adapter(createAdapter(pubClient, subClient));
//   console.log("🔗 Socket.IO Redis adapter connected");

//   // Now initialize controllers
//   new ChatController(io);
//   // new OfferController(io);
// }

// initializeSocketIO().catch(console.error);
/* ============================================ */

async function checkDatabaseConnection() {
  try {
    await sequelize.authenticate();
    logger.info('Database connected...');
    await sequelize.sync();
    logger.info('Database synchronized.');
  } catch (err) {
    logger.error('Failed to connect to the database:', err);
    process.exit(1);
  }
}

checkDatabaseConnection();

// API ROUTES
app.use('/api', softLimiter, dpRoute);
app.use('/api', profileRoute);
app.use('/api', authRouter);
app.use('/api', softLimiter, homeRoute);
app.use('/api', softLimiter, searchHistoryRoutes);
app.use('/api', softLimiter, fileRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api', softLimiter, appSettingsRoutes);

// TEST ROUTES
app.get('/', (req, res) => res.send('Welcome!'));
app.get('/test', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'socket-test.html'));
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint not found.' });
});

// Error Handler
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  res.status(status).json({ message: err.message || "Internal Server Error" });
});

// Start server
const port = process.env.PORT || 3000;
server.listen(port, () => {
  logger.info(`Server running @ ${port}`);
});











// require('dotenv').config(); // Load environment variables
// require('express-async-errors'); // To handle async errors in Express routes
// const express = require('express');
// const http = require('http');
// const socketIo = require('socket.io');
// const cors = require('cors');
// const path = require('path');

// const morgan = require('morgan');
// const requestId = require('express-request-id')();
// const { v4: uuidv4 } = require('uuid');
// const logger = require('./lib/logger'); // central logger

// const sequelize = require('./config/db');
// require('./models/association');
// const rateLimit = require('express-rate-limit');
// const dpRoute = require('./routes/dpRoutes');
// const profileRoute = require('./routes/profileRoutes');
// const authRouter = require('./routes/authRoutes');
// const homeRoute = require('./routes/homeRoutes');
// const searchHistoryRoutes = require('./routes/searchHistoryRoutes');
// const ChatController = require('./controllers/ChatController');
// const OfferController = require('./controllers/offerController');
// const fileRoutes = require('./routes/FileRoute');
// // const offerRoutes = require('./routes/offerRoutes');
// const uploadRoutes = require('./routes/uploadRoutes');
// const { initSocket } = require('./socket'); // Import socket initializer
// // const multer = require('multer'); // To handle form-data
// const paymentRoutes = require('./routes/paymentRoutes');
// const walletRoutes = require('./routes/walletRoutes');
// const appSettingsRoutes = require('./routes/appSettingsRoutes');

// // Initialize Express app and middleware
// const app = express();
// app.use(requestId); // add request id early
// // Morgan -> send logs into winston
// morgan.token('id', (req) => req.id || '-');
// app.use(morgan(':id :method :url :status :res[content-length] - :response-time ms', {
//   stream: { write: msg => logger.info(msg.trim()) }
// }));
// // const upload = multer(); // Initialize multer middleware
// app.use(express.json());
// app.use(cors());

// // app.use(upload.any()); // For form-data requests

// // 🟡 Soft limiter: 60 req/min per IP for general APIs
// const softLimiter = rateLimit({
//   windowMs: 60 * 1000, // 1 minute
//   max: 30,             // 30 requests per minute per IP
//   message: {
//     success: false,
//     message: 'Too many requests. Please wait a minute and try again.',
//   },
//   standardHeaders: true,
//   legacyHeaders: false,
// });


// // Routes
// app.use('/api/payment', softLimiter, paymentRoutes);
// app.use('/api/wallet', softLimiter, walletRoutes);

// // Static files
// app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// app.use('/api/uploads', express.static(path.join(__dirname, 'uploads'))); // Duplicate removed

// // Create HTTP server and Socket.IO
// const server = http.createServer(app);
// const io = socketIo(server, {
//   transports: ['websocket', 'polling'],
//   cors: {
//     origin: "*", // Allow all origins for testing
//     methods: ["GET", "POST"],
//   },
// });

// // Initialize database connection
// async function checkDatabaseConnection() {
//   try {
//     await sequelize.authenticate();
//     logger.info('Database connected...');
//     await sequelize.sync();
//     logger.info('Database synchronized.');
//   } catch (err) {
//     logger.error('Failed to connect to the database:', err);
//     process.exit(1);
//   }
// }

// checkDatabaseConnection();

// // Initialize ChatController and Socket.IO
// new ChatController(io);// Initialize OfferController
// // new OfferController(io);
// // initSocket(server);

// // API Routes
// app.use('/api', softLimiter, dpRoute);
// app.use('/api', profileRoute);
// app.use('/api', authRouter);
// app.use('/api', softLimiter, homeRoute);
// app.use('/api', softLimiter, searchHistoryRoutes);
// app.use('/api', softLimiter, fileRoutes);
// // app.use('/api', softLimiter, offerRoutes);
// app.use('/api/upload', uploadRoutes);
// app.use('/api', softLimiter, appSettingsRoutes);

// // Test routes
// app.get('/', (req, res) => {
//   res.send('Welcome to the Home Page!');
// });

// app.get('/test', (req, res) => {
//   res.sendFile(path.join(__dirname, 'public', 'socket-test.html'));
// });

// app.get('/api/data', (req, res) => {
//   res.json({ message: 'API Data Route is working!', data: [1, 2, 3, 4, 5] });
// });

// app.post('/api/submit', (req, res) => {
//   const { name, email } = req.body;
//   res.json({ message: 'Data received', name, email });
// });

// app.get('/api/users/:id', (req, res) => {
//   const userId = req.params.id;
//   res.json({ message: `User ID received: ${userId}` });
// });

// // Fallback route for undefined endpoints
// app.use((req, res) => {
//   res.status(404).json({
//     success: false,
//     message: 'Endpoint not found.',
//   });
// });

// // Error handling middleware
// app.use((err, req, res, next) => {
//   const statusCode = err.statusCode || 500;
//   const message = err.message || 'Internal Server Error';
//   res.status(statusCode).json({ message });
// });

// // Start server
// const port = process.env.PORT || 3000;
// server.listen(port, () => {
//   logger.info(`Server is running on port ${port}`);
// });





























// const express = require('express');
// const http = require('http');
// const socketIo = require('socket.io');
// const cors = require('cors');
// const path = require('path');
// const sequelize = require('./config/db');

// const dpRoute = require('./routes/dpRoutes');
// const profileRoute = require('./routes/profileRoutes');
// const authRouter = require('./routes/authRoutes');
// const homeRoute = require('./routes/homeRoutes');
// const searchHistoryRoutes = require('./routes/searchHistoryRoutes');
// const ChatController = require('./controllers/ChatController');
// const fileRoutes = require('./routes/FileRoute');
// // const offerRoutes = require('./routes/offerRoutes');
// const uploadRoutes = require('./routes/uploadRoutes');
// const { initSocket } = require('./socket'); // Import socket initializer

// // Initialize Express app and middleware
// const app = express();
// app.use(express.json());
// app.use(cors());

// // Static files
// app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// app.use('/api/uploads', express.static(path.join(__dirname, 'uploads'))); // Duplicate removed

// // Create HTTP server and Socket.IO
// const server = http.createServer(app);
// const io = socketIo(server, {
//   cors: {
//     origin: "*",
//     methods: ["GET", "POST"],
//   },
// });

// // Initialize database connection
// async function checkDatabaseConnection() {
//   try {
//     await sequelize.authenticate();
//     logger.info('Database connected...');
//     await sequelize.sync();
//     logger.info('Database synchronized.');
//   } catch (err) {
//     logger.error('Failed to connect to the database:', err);
//     process.exit(1);
//   }
// }

// checkDatabaseConnection();

// // Initialize ChatController and Socket.IO
// new ChatController(io);
// initSocket(server);

// // API Routes
// app.use('/api', dpRoute);
// app.use('/api', profileRoute);
// app.use('/api', authRouter);
// app.use('/api', homeRoute);
// app.use('/api', searchHistoryRoutes);
// app.use('/api', fileRoutes);
// // app.use('/api', offerRoutes);
// app.use('/api/upload', uploadRoutes);

// // Test routes
// app.get('/', (req, res) => {
//   res.send('Welcome to the Home Page!');
// });

// app.get('/test', (req, res) => {
//   res.send('Test Route is working!');
// });

// app.get('/api/data', (req, res) => {
//   res.json({ message: 'API Data Route is working!', data: [1, 2, 3, 4, 5] });
// });

// app.post('/api/submit', (req, res) => {
//   const { name, email } = req.body;
//   res.json({ message: 'Data received', name, email });
// });

// app.get('/api/users/:id', (req, res) => {
//   const userId = req.params.id;
//   res.json({ message: `User ID received: ${userId}` });
// });

// // Fallback route for undefined endpoints
// app.use((req, res) => {
//   res.status(404).json({
//     success: false,
//     message: 'Endpoint not found.',
//   });
// });

// // Error handling middleware
// app.use((err, req, res, next) => {
//   const statusCode = err.statusCode || 500;
//   const message = err.message || 'Internal Server Error';
//   res.status(statusCode).json({ message });
// });

// // Start server
// const port = process.env.PORT || 3000;
// server.listen(port, () => {
//   logger.info(`Server is running on port ${port}`);
// });































// const express = require('express');
// const http = require('http');
// const socketIo = require('socket.io');
// const cors = require('cors');
// const path = require('path');
// const sequelize = require('./config/db');

// const dpRoute = require('./routes/dpRoutes')
// const profileRoute = require('./routes/profileRoutes')
// const authRouter = require('./routes/authRoutes');
// const homeRoute = require('./routes/homeRoutes')
// const searchHistoryRoutes = require('./routes/searchHistoryRoutes'); // Adjust the path as necessary
// const ChatController = require('./controllers/ChatController');
// const fileRoutes = require('./routes/FileRoute');

// // Middleware

// const app = express();
// app.use(express.json());
// // app.use(bodyParser.json());
// // app.use(bodyParser.urlencoded({ extended: true }));
// app.use(cors());
// app.options('*', cors());

// const server = http.createServer(app);
// const io = socketIo(server, {
//   cors: {
//     origin: "*",
//     methods: ["GET", "POST"]
//   }
// });

// async function checkDatabaseConnection() {
//   try {
//     await sequelize.sync();  // Sync models to the database
//     logger.info('Database connection and models sync established.');
//   } catch (err) {
//     logger.error('Failed to connect to the database:', err);
//     process.exit(1);
//   }
// }

// checkDatabaseConnection();
// new ChatController(io);

// // Uncomment if you have static files to serve
// app.use('/api/uploads', express.static(path.join(__dirname, 'uploads')));


// app.use('/api', dpRoute);
// app.use('/api', profileRoute);
// app.use('/api', authRouter);
// app.use('/api', homeRoute);
// app.use('/api', searchHistoryRoutes);
// app.use('/api', fileRoutes); // This should be correct now


// // Test routes
// app.get('/', (req, res) => {
//   res.send('Welcome to the Home Page!');
// });

// app.get('/test', (req, res) => {
//   res.send('Test Route is working!');
// });

// app.get('/api/data', (req, res) => {
//   res.json({ message: 'API Data Route is working!', data: [1, 2, 3, 4, 5] });
// });

// app.post('/api/submit', (req, res) => {
//   const { name, email } = req.body;
//   res.json({ message: 'Data received', name, email });
// });

// app.get('/api/users/:id', (req, res) => {
//   const userId = req.params.id;
//   res.json({ message: `User ID received: ${userId}` });
// });


// // Error handling middleware
// app.use((err, req, res, next) => {
//   const statusCode = err.statusCode || 500;
//   const message = err.message || 'Internal Server Error';
//   res.status(statusCode).json({ message });
// });

// // Start server
// const port = process.env.PORT || 3000;
// server.listen(port, () => {
//   logger.info(`Server is running on port ${port}`);
// });