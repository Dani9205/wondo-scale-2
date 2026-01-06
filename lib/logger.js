// lib/logger.js
const { createLogger, format, transports } = require('winston');
require('winston-daily-rotate-file');

const jsonFormat = format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.splat(),
    format.json()
);

const consoleFormat = format.combine(
    format.colorize(),
    format.timestamp(),
    format.printf(({ level, message, timestamp, stack, ...meta }) => {
        const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
        return `${timestamp} ${level}: ${stack || message}${metaStr}`;
    })
);

const dailyRotateFileTransport = new transports.DailyRotateFile({
    filename: 'logs/app-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxFiles: '14d',
    zippedArchive: true,
    level: process.env.LOG_LEVEL || 'info'
});

const logger = createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: jsonFormat,
    transports: [
        dailyRotateFileTransport,
        new transports.Console({ format: consoleFormat })
    ],
    exceptionHandlers: [
        new transports.File({ filename: 'logs/exceptions.log' })
    ],
    rejectionHandlers: [
        new transports.File({ filename: 'logs/rejections.log' })
    ],
    exitOnError: false,
});

module.exports = logger;
