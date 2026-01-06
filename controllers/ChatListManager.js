const { Op, Sequelize } = require('sequelize');
const { User, Chat } = require('../models/association')
const logger = require('../lib/logger');

// Helper function to parse deletedBy safely
function parseDeletedByOnce(chat) {
  if (chat._deletedByParsed) return chat._deletedByParsed;
  try {
    const raw = chat.deletedBy;
    const parsed = Array.isArray(raw) ? raw : JSON.parse(raw || '[]');
    chat._deletedByParsed = parsed;
    return parsed;
  } catch (e) {
    chat._deletedByParsed = [];
    return chat._deletedByParsed;
  }
}

class ChatListManager {
  constructor(io, connectedUsers) {
    this.io = io;
    this.connectedUsers = connectedUsers;
    this.initializeSocketEvents();
  }

  initializeSocketEvents() {
    this.io.on('connection', (socket) => {
      logger.info('User connected:', socket.id);

      socket.on('joinRoom', async (data) => {
        const userId = data.userId;
        if (!userId) {
          logger.error('User ID is required to join the room.');
          return;
        }

        socket.join(userId);
        // Use the optimized version
        await this.fetchAndEmitChatListOptimized(socket, userId);
      });

      socket.on('disconnect', () => {
        logger.info('User disconnected:', socket.id);
      });
    });
  }

  /**
   * OPTIMIZED VERSION: Fetches chat list efficiently with database-level aggregation
   */
  // In ChatListManager.js
  async fetchAndEmitChatListOptimized(socket, userIdRaw) {
    try {
      const userId = Number(userIdRaw);
      const userRoom = String(userId);

      // Step 1: Get latest messages per conversation excluding deleted
      const latestMessages = await Chat.findAll({
        attributes: [
          [Sequelize.fn('MAX', Sequelize.col('id')), 'latestId'],
          [Sequelize.literal(`CASE WHEN senderId = ${userId} THEN receiverId ELSE senderId END`), 'otherUserId']
        ],
        where: {
          [Op.or]: [{ senderId: userId }, { receiverId: userId }],
          deletedBy: { [Op.notLike]: `%${userId}%` } // DB-level filtering
        },
        group: ['otherUserId'],
        order: [[Sequelize.fn('MAX', Sequelize.col('id')), 'DESC']],
        limit: 50, // last 50 chats only
        raw: true
      });

      const latestMessageIds = latestMessages.map(m => m.latestId);

      const chatMessages = await Chat.findAll({
        where: { id: { [Op.in]: latestMessageIds } },
        include: [
          { model: User, as: 'Sender', attributes: ['id', 'name', 'dp', 'isOnline', 'lastSeen'] },
          { model: User, as: 'Receiver', attributes: ['id', 'name', 'dp', 'isOnline', 'lastSeen'] }
        ],
        order: [['createdAt', 'DESC']]
      });

      socket ? socket.emit('chatList', { chatList: chatMessages }) :
        this.io.of('/').to(userRoom).emit('chatListUpdate', { chatList: chatMessages });

    } catch (err) {
      logger.error('Error fetching optimized chat list:', err);
    }
  }


  /**
   * LEGACY VERSION: Fallback method (keeping for compatibility)
   */
  async fetchAndEmitChatListLegacy(socket, userIdRaw) {
    try {
      if (!userIdRaw) return;
      const userId = Number(userIdRaw);
      const userRoom = String(userId);

      // Get unread counts
      const unreadRows = await Chat.findAll({
        where: {
          receiverId: userId,
          readStatus: 0
        },
        attributes: ['senderId', [Sequelize.fn('COUNT', Sequelize.col('id')), 'cnt']],
        group: ['senderId'],
        raw: true
      });

      const unreadMap = {};
      unreadRows.forEach(r => {
        unreadMap[String(r.senderId)] = Number(r.cnt || 0);
      });

      // Get recent messages with limit
      const chatListResults = await Chat.findAll({
        where: {
          [Op.or]: [{ senderId: userId }, { receiverId: userId }]
        },
        include: [
          { model: User, as: 'Sender' },
          { model: User, as: 'Receiver' }
        ],
        order: [['createdAt', 'DESC']],
        limit: 100
      });

      const uniqueChats = {};
      const messagesByChatKey = {};

      chatListResults.forEach(chat => {
        const chatKey = chat.senderId < chat.receiverId
          ? `${chat.senderId}-${chat.receiverId}`
          : `${chat.receiverId}-${chat.senderId}`;

        if (!messagesByChatKey[chatKey]) messagesByChatKey[chatKey] = [];
        messagesByChatKey[chatKey].push(chat);

        if (!uniqueChats[chatKey]) {
          const otherUserId = chat.senderId === userId ? chat.Receiver.id : chat.Sender.id;
          const otherUser = chat.senderId === userId ? chat.Receiver : chat.Sender;
          const isDeleted = parseDeletedByOnce(chat).includes(userId);

          uniqueChats[chatKey] = {
            chatKey,
            userId: otherUser.id,
            userName: otherUser.name,
            userDp: otherUser.dp,
            lastSeen: otherUser.lastSeen,
            isOnline: otherUser.isOnline,
            message: isDeleted ? null : chat.message,
            type: chat.type,
            senderId: chat.senderId,
            messageCreatedAt: chat.createdAt,
            readStatus: chat.readStatus,
            unreadCount: 0,
            isDeleted
          };
        }
      });

      // Handle deleted last messages
      Object.keys(uniqueChats).forEach(chatKey => {
        const entry = uniqueChats[chatKey];
        if (entry.isDeleted) {
          const candidates = messagesByChatKey[chatKey] || [];
          let found = null;
          for (const c of candidates) {
            if (String(c.createdAt) === String(entry.messageCreatedAt)) continue;
            const deletedArr = parseDeletedByOnce(c);
            if (!deletedArr.includes(userId)) {
              found = c;
              break;
            }
          }

          if (found) {
            entry.message = found.message;
            entry.messageCreatedAt = found.createdAt;
            entry.readStatus = found.readStatus;
            entry.isDeleted = false;
          } else {
            entry.message = 'No Messages';
            entry.messageCreatedAt = null;
            entry.readStatus = null;
          }
        }
      });

      // Apply unread counts
      Object.values(uniqueChats).forEach(entry => {
        entry.unreadCount = unreadMap[String(entry.userId)] || 0;
      });

      const chatList = Object.values(uniqueChats)
        .map(c => ({
          chatKey: c.chatKey,
          userId: c.userId,
          userName: c.userName,
          userDp: c.userDp,
          lastSeen: c.lastSeen,
          isOnline: !!c.isOnline,
          message: c.message,
          type: c.type,
          senderId: c.senderId,
          messageCreatedAt: c.messageCreatedAt,
          readStatus: c.readStatus,
          unreadCount: c.unreadCount,
          isDeleted: c.isDeleted
        }))
        .sort((a, b) => {
          const ta = a.messageCreatedAt ? new Date(a.messageCreatedAt).getTime() : 0;
          const tb = b.messageCreatedAt ? new Date(b.messageCreatedAt).getTime() : 0;
          return tb - ta;
        });

      const response = { chatList };

      if (socket) {
        socket.emit('chatList', response);
      } else {
        this.io.of('/').to(userRoom).emit('chatListUpdate', response); // ✅
      }

      logger.info('Legacy chat list sent to user ID:', userId);
    } catch (error) {
      logger.error('Error in legacy chat list fetch:', error);
    }
  }

  /**
   * Get unread count between two specific users
   */
  async getUnreadCount(senderId, receiverId) {
    try {
      const unreadCount = await Chat.count({
        where: {
          senderId: senderId,
          receiverId: receiverId,
          readStatus: 0,
        }
      });
      return unreadCount;
    } catch (error) {
      logger.error('Error fetching unread count:', error);
      return 0;
    }
  }

  /**
   * Update chat list for both users after a new message
   */
  async updateChatListAfterNewMessage(senderId, receiverId) {
    try {
      logger.info(`Updating chat list for ${senderId} and ${receiverId}`);

      // Use optimized version for both users
      await this.fetchAndEmitChatListOptimized(null, senderId);
      await this.fetchAndEmitChatListOptimized(null, receiverId);

      logger.info(`Chat list updated for ${senderId} and ${receiverId}`);
    } catch (error) {
      logger.error('Error updating chat list after new message:', error);
    }
  }

  /**
   * BONUS: Paginated chat list for very large datasets
   */
  async fetchPaginatedChatList(userId, page = 1, limit = 20) {
    try {
      const offset = (page - 1) * limit;
      const userIdNum = Number(userId);

      // Get paginated conversations
      const conversations = await Chat.findAll({
        attributes: [
          [Sequelize.literal(`
            CASE 
              WHEN senderId = ${userIdNum} THEN receiverId
              ELSE senderId
            END
          `), 'otherUserId'],
          [Sequelize.fn('MAX', Sequelize.col('createdAt')), 'lastMessageTime']
        ],
        where: {
          [Op.or]: [
            { senderId: userIdNum },
            { receiverId: userIdNum }
          ]
        },
        group: [
          Sequelize.literal(`
            CASE 
              WHEN senderId = ${userIdNum} THEN receiverId
              ELSE senderId
            END
          `)
        ],
        order: [[Sequelize.literal('lastMessageTime'), 'DESC']],
        limit: limit,
        offset: offset,
        raw: true
      });

      // Similar processing as fetchAndEmitChatListOptimized...
      return conversations;
    } catch (error) {
      logger.error('Error fetching paginated chat list:', error);
      return [];
    }
  }
}

module.exports = ChatListManager;









// old shehzy
// const { Op } = require('sequelize');
// const { User, Chat } = require('../models/association')
// const logger = require('../lib/logger');
// // const User = require('../models/User');
// // const Chat = require('../models/Chat');
// // place near top of file (helpers)
// function parseDeletedByOnce(chat) {
//   if (chat._deletedByParsed) return chat._deletedByParsed;
//   try {
//     const raw = chat.deletedBy;
//     const parsed = Array.isArray(raw) ? raw : JSON.parse(raw || '[]');
//     chat._deletedByParsed = parsed;
//     return parsed;
//   } catch (e) {
//     chat._deletedByParsed = [];
//     return chat._deletedByParsed;
//   }
// }

// class ChatListManager {
//   constructor(io, connectedUsers) {
//     this.io = io;
//     this.connectedUsers = connectedUsers; // 👈 store reference
//     this.initializeSocketEvents();
//   }

//   initializeSocketEvents() {
//     this.io.on('connection', (socket) => {
//       logger.info('User connected:', socket.id);

//       socket.on('joinRoom', async (data) => {
//         const userId = data.userId;
//         if (!userId) {
//           logger.error('User ID is required to join the room.');
//           return;
//         }

//         socket.join(userId);
//         // Fetch and emit chat list when a user joins a room
//         await this.fetchAndEmitChatList(socket, userId);
//       });

//       socket.on('disconnect', () => {
//         logger.info('User disconnected:', socket.id);
//       });
//     });
//   }

//   //   async fetchAndEmitChatList(socket, userId) {
//   //     try {
//   //         // First, fetch all the last messages for the user
//   //         const chatListResults = await Chat.findAll({
//   //             where: {
//   //                 [Op.or]: [
//   //                     { senderId: userId },
//   //                     { receiverId: userId }
//   //                 ]
//   //             },
//   //             include: [
//   //                 {
//   //                     model: User,
//   //                     as: 'Sender',
//   //                     attributes: ['id', 'name', 'dp', 'createdAt'],
//   //                 },
//   //                 {
//   //                     model: User,
//   //                     as: 'Receiver',
//   //                     attributes: ['id', 'name', 'dp', 'createdAt'],
//   //                 }
//   //             ],
//   //             order: [['createdAt', 'DESC']],
//   //         });

//   //         // Create a map to hold the last message for each unique chat
//   //         const uniqueChats = {};

//   //         chatListResults.forEach(chat => {
//   //             const chatKey = chat.senderId < chat.receiverId
//   //                 ? `${chat.senderId}-${chat.receiverId}`
//   //                 : `${chat.receiverId}-${chat.senderId}`;

//   //             // Only store the last message for each unique chat
//   //             if (!uniqueChats[chatKey]) {
//   //                 uniqueChats[chatKey] = {
//   //                     userId: chat.senderId === userId ? chat.Receiver.id : chat.Sender.id,
//   //                     userName: chat.senderId === userId ? chat.Receiver.name : chat.Sender.name,
//   //                     userDp: chat.senderId === userId ? chat.Receiver.dp : chat.Sender.dp,
//   //                     date: chat.senderId === userId ? chat.Receiver.createdAt : chat.Sender.createdAt,
//   //                     message: chat.message,
//   //                     messageCreatedAt: chat.createdAt,
//   //                     readStatus: chat.readStatus,
//   //                     unreadCount: 0, // Initialize unreadCount
//   //                 };
//   //             }

//   //             // Increment unreadCount if userId equals receiverId and readStatus is 0
//   //             if (chat.receiverId === userId && chat.readStatus === 0) {
//   //                 uniqueChats[chatKey].unreadCount++;
//   //             }
//   //         });

//   //         const response = {
//   //             chatList: Object.values(uniqueChats),
//   //         };

//   //         if (socket) {
//   //             socket.emit('chatList', response);
//   //         } else {
//   //             this.io.to(userId).emit('chatListUpdate', response);
//   //         }

//   //         logger.info('Chat list sent to user ID:', userId);
//   //     } catch (error) {
//   //         logger.error('Error fetching chat list:', error);
//   //     }
//   // }



//   async fetchAndEmitChatList(socket, userIdRaw) {
//     try {
//       if (!userIdRaw) return;
//       const userId = Number(userIdRaw); // normalize to number for comparisons
//       const userRoom = String(userId);  // normalize for socket rooms

//       // 1) Get unread counts per conversation where this user is receiver
//       // We want unread messages grouped by senderId (i.e., unread from each other user)
//       const unreadRows = await Chat.findAll({
//         where: {
//           receiverId: userId,
//           readStatus: 0
//         },
//         attributes: ['senderId', [Chat.sequelize.fn('COUNT', Chat.sequelize.col('id')), 'cnt']],
//         group: ['senderId'],
//         raw: true
//       });

//       // Build a map senderId -> unreadCount
//       const unreadMap = {};
//       unreadRows.forEach(r => {
//         unreadMap[String(r.senderId)] = Number(r.cnt || 0);
//       });

//       // 2) Fetch recent messages for this user.
//       // NOTE: for large systems replace this with a DB-level "last message per conversation" query.
//       const chatListResults = await Chat.findAll({
//         where: {
//           [Op.or]: [{ senderId: userId }, { receiverId: userId }]
//         },
//         include: [
//           { model: User, as: 'Sender' },
//           { model: User, as: 'Receiver' }
//         ],
//         order: [['createdAt', 'DESC']],
//         limit: 1000 // safety cap: do not load infinite rows in one request
//       });

//       // 3) Build uniqueChats using the most recent message per conversation (unique key)
//       const uniqueChats = {}; // key -> { dto... }
//       // also keep an index of message lists per chatKey to allow searching previous messages without repeated DB calls
//       const messagesByChatKey = {};

//       chatListResults.forEach(chat => {
//         const chatKey = chat.senderId < chat.receiverId
//           ? `${chat.senderId}-${chat.receiverId}`
//           : `${chat.receiverId}-${chat.senderId}`;

//         // store message list by chatKey for fallback search
//         if (!messagesByChatKey[chatKey]) messagesByChatKey[chatKey] = [];
//         messagesByChatKey[chatKey].push(chat);

//         if (!uniqueChats[chatKey]) {
//           const otherUserId = chat.senderId === userId ? chat.Receiver.id : chat.Sender.id;
//           const otherUser = chat.senderId === userId ? chat.Receiver : chat.Sender;

//           // parse deletedBy just once for this message
//           const isDeleted = parseDeletedByOnce(chat).includes(userId);

//           uniqueChats[chatKey] = {
//             chatKey,
//             userId: otherUser.id,
//             userName: otherUser.name,
//             userDp: otherUser.dp,
//             lastSeen: otherUser.lastSeen,
//             isOnline: otherUser.isOnline,
//             message: isDeleted ? null : chat.message,
//             type: chat.type,
//             senderId: chat.senderId,
//             messageCreatedAt: chat.createdAt,
//             readStatus: chat.readStatus,
//             unreadCount: 0,
//             isDeleted // true if the last (most recent) message was deleted by current user
//           };
//         }

//         // accumulate unread counts for this conversation (we'll override with unreadMap later)
//         // Note: don't increment here; unreadMap below is authoritative.
//       });

//       // 4) For any chat where the last message is deleted, try to find the next-not-deleted message from the cached list
//       Object.keys(uniqueChats).forEach(chatKey => {
//         const entry = uniqueChats[chatKey];
//         if (entry.isDeleted) {
//           const candidates = messagesByChatKey[chatKey] || [];
//           let found = null;
//           for (const c of candidates) {
//             // skip the message that is the last (same createdAt) or skip messages deleted by the user
//             if (String(c.createdAt) === String(entry.messageCreatedAt)) continue;
//             const deletedArr = parseDeletedByOnce(c);
//             if (!deletedArr.includes(userId)) {
//               found = c;
//               break;
//             }
//           }

//           if (found) {
//             entry.message = found.message;
//             entry.messageCreatedAt = found.createdAt;
//             entry.readStatus = found.readStatus;
//             entry.isDeleted = false;
//           } else {
//             entry.message = 'No Messages';
//             entry.messageCreatedAt = null;
//             entry.readStatus = null;
//           }
//         }
//       });

//       // 5) Attach correct unreadCount using unreadMap
//       Object.values(uniqueChats).forEach(entry => {
//         // unread messages where current user is receiver and otherUser is sender
//         entry.unreadCount = unreadMap[String(entry.userId)] || 0;
//       });

//       // 6) Build DTO list and sort by messageCreatedAt desc (most recent first)
//       const chatList = Object.values(uniqueChats)
//         .map(c => ({
//           chatKey: c.chatKey,
//           userId: c.userId,
//           userName: c.userName,
//           userDp: c.userDp,
//           lastSeen: c.lastSeen,
//           isOnline: !!c.isOnline,
//           message: c.message,
//           type: c.type,
//           senderId: c.senderId,
//           messageCreatedAt: c.messageCreatedAt,
//           readStatus: c.readStatus,
//           unreadCount: c.unreadCount,
//           isDeleted: c.isDeleted
//         }))
//         .sort((a, b) => {
//           const ta = a.messageCreatedAt ? new Date(a.messageCreatedAt).getTime() : 0;
//           const tb = b.messageCreatedAt ? new Date(b.messageCreatedAt).getTime() : 0;
//           return tb - ta;
//         });

//       const response = { chatList };

//       if (socket) {
//         socket.emit('chatList', response);
//       } else {
//         this.io.to(userRoom).emit('chatListUpdate', response);
//       }

//       logger.info('Chat list sent to user ID:', userId);
//     } catch (error) {
//       logger.error('Error fetching chat list:', error);
//     }
//   }




//   async getUnreadCount(senderId, receiverId, userId) {
//     try {
//       const unreadCount = await Chat.count({
//         where: {
//           senderId: senderId,
//           receiverId: receiverId,
//           readStatus: 0,
//         }
//       });
//       return unreadCount;
//     } catch (error) {
//       logger.error('Error fetching unread count:', error);
//       return 0;
//     }
//   }

//   async updateChatListAfterNewMessage(senderId, receiverId) {
//     try {
//       logger.info(`Updating chat list for sender ID: ${senderId} and receiver ID: ${receiverId}`);

//       // // Check if sender is online
//       // if (this.connectedUsers.has(senderId)) {
//       //   await this.fetchAndEmitChatList(null, senderId);
//       // }

//       // // Check if receiver is online
//       // if (this.connectedUsers.has(receiverId)) {
//       //   await this.fetchAndEmitChatList(null, receiverId);
//       // }

//       await this.fetchAndEmitChatList(null, senderId);
//       await this.fetchAndEmitChatList(null, receiverId);

//       logger.info(`Chat list updated for sender ID: ${senderId} and receiver ID: ${receiverId}`);
//     } catch (error) {
//       logger.error('Error updating chat list after new message:', error);
//     }
//   }
// }

// module.exports = ChatListManager;
