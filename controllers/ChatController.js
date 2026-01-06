const Chat = require('../models/Chat');
const User = require('../models/User');
const Block = require('../models/Block');
const ChatListManager = require('./ChatListManager');
const OfferController = require('./offerController');
const { Op } = require('sequelize');
const logger = require('../lib/logger');


function getParsedDeletedBy(messageInstance) {
  if (messageInstance._deletedByParsed) return messageInstance._deletedByParsed;
  const raw = messageInstance.deletedBy;
  try {
    const parsed = Array.isArray(raw) ? raw : JSON.parse(raw || '[]');
    messageInstance._deletedByParsed = parsed;
    return parsed;
  } catch (e) {
    // fallback to empty array if corrupted
    messageInstance._deletedByParsed = [];
    return messageInstance._deletedByParsed;
  }
}

function setDeletedByAndMark(messageInstance, arr) {
  // update instance property and keep cache consistent
  messageInstance._deletedByParsed = arr;
  // store as string for DB text column
  messageInstance.deletedBy = JSON.stringify(arr);
}

class ChatController {
  constructor(io) {
    this.io = io;
    this.connectedUsers = new Map(); // ✅ This was missing from your original constructor
    this.chatListManager = new ChatListManager(io, this.connectedUsers);
    this.OfferController = new OfferController(io);
    this.initializeSocketEvents();
  }

  initializeSocketEvents() {
    this.io.on('connection', (socket) => {
      logger.info('User connected with socket ID:', socket.id);

      // Save userId when user joins
      // In userOnline event:
      socket.on('userOnline', async ({ userId }) => {
        if (!userId) return;

        this.connectedUsers.set(userId, socket.id);

        await User.update({ isOnline: true }, { where: { id: userId } });

        this.io.of('/').emit('otherUserInfo', {
          user: await User.findByPk(userId, { attributes: { exclude: ['password'] } })
        });

        // No need to call updateChatListAfterNewMessage here
        // unless you have a specific reason to do so
        await this.chatListManager.fetchAndEmitChatList(null, userId);
        logger.info('User connected with id:', userId);
        socket.broadcast.emit('userOnline', { userId });
      });


      // Handle joining the chat
      // ChatController.js
      socket.on('joinChat', async ({ userId, otherUserId, page = 1 }) => {
        if (!userId || !otherUserId) return;
        const limit = 20;
        const offset = (page - 1) * limit;

        const messages = await Chat.findAll({
          where: {
            [Op.or]: [
              { senderId: userId, receiverId: otherUserId },
              { senderId: otherUserId, receiverId: userId }
            ],
            deletedBy: { [Op.notLike]: `%${userId}%` } // DB-level deleted filter
          },
          include: [
            { model: User, as: 'Sender', attributes: ['id', 'name', 'dp'] },
            { model: User, as: 'Receiver', attributes: ['id', 'name', 'dp'] }
          ],
          order: [['createdAt', 'DESC']],
          limit,
          offset
        });

        // Send messages in ascending order
        socket.emit('previousMessages', messages.reverse());
      });


      // Handle sending a message
      // socket.on('sendMessage', async (messageData) => {
      //   const { senderId, receiverId, message: messageContent, type } = messageData;

      //   if (!senderId || !receiverId || !messageContent) {
      //     logger.error('Sender ID, receiver ID, and message content are required.');
      //     return;
      //   }

      //   try {
      //     // Create and emit new message to the room
      //     const newMessage = await Chat.create({
      //       senderId,
      //       receiverId,
      //       message: messageContent,
      //       type,
      //       readStatus: 0
      //     });



      //     const roomName = [senderId, receiverId].sort().join('-');
      //     this.io.to(roomName).emit('receiveMessage', newMessage);

      //     // Update chat lists for both sender and receiver
      //     await this.chatListManager.updateChatListAfterNewMessage(senderId, receiverId);
      //   } catch (error) {
      //     logger.error('Error sending message:', error);
      //   }
      // });
      socket.on('sendMessage', async (messageData) => {
        const { senderId, receiverId, message: messageContent, type } = messageData;

        if (!senderId || !receiverId || !messageContent) {
          logger.error('Sender ID, receiver ID, and message content are required.');
          return;
        }

        try {
          // Create and emit new message to the room
          const newMessage = await Chat.create({
            senderId,
            receiverId,
            message: messageContent,
            type,
            readStatus: 0
          });

          // Populate with sender info before sending
          const populatedMessage = await Chat.findByPk(newMessage.id, {
            include: [
              { model: User, as: 'Sender', attributes: ['id', 'name', 'dp'] },
              { model: User, as: 'Receiver', attributes: ['id', 'name', 'dp'] },
            ]
          });

          // Use io.of('/').to() for cross-server room broadcasting
          const roomName = [senderId, receiverId].sort().join('-');
          this.io.of('/').to(roomName).emit('receiveMessage', populatedMessage);

          // Update chat lists for both sender and receiver
          await this.chatListManager.updateChatListAfterNewMessage(senderId, receiverId);

        } catch (error) {
          logger.error('Error sending message:', error);
        }
      });

      socket.on('markAllAsRead', async (data) => {
        const { receiverId, senderId } = data;

        if (!receiverId || !senderId) {
          logger.error('Receiver ID and Sender ID are required to mark messages as read.');
          return;
        }

        try {
          logger.info(`Marking messages as read for senderId: ${senderId}, receiverId: ${receiverId}`);

          // Update the read status of messages using Sequelize
          const [updatedCount] = await Chat.update(
            { readStatus: 1 }, // Update to read
            {
              where: {
                receiverId: receiverId,
                senderId: senderId,
                readStatus: 0 // Only update unread messages
              }
            }
          );

          if (updatedCount === 0) {
            console.warn('No messages updated. Check the parameters.');
          } else {
            logger.info(`Marked ${updatedCount} messages as read for conversation between ${senderId} and ${receiverId}`);
          }

          // Notify the receiver that messages have been marked as read
          socket.emit('messagesMarkedAsRead', { receiverId });

          // Notify the sender about the read status update
          const roomName = [senderId, receiverId].sort().join('-');
          this.io.of('/').to(roomName).emit('messageReadStatusUpdated', { receiverId });

          // Notify the sender directly about the read status
          this.io.of('/').to(senderId.toString()).emit('messageReadByReceiver', {
            receiverId,
            senderId,
            message: `Receiver with ID ${receiverId} has marked your messages as read.`
          });

          // Also update chat list for the sender and receiver
          await this.chatListManager.updateChatListAfterNewMessage(senderId, receiverId);

        } catch (error) {
          logger.error('Error marking messages as read:', error);
        }
      });

      socket.on('deleteMessage', async ({ userId, messageId }) => {
        try {
          const message = await Chat.findByPk(messageId);

          if (!message) {
            socket.emit('error', { message: 'Message not found' });
            return;
          }

          const prevArr = getParsedDeletedBy(message);
          const updatedSet = new Set(prevArr);
          updatedSet.add(userId);
          const updatedArr = Array.from(updatedSet);

          // Only update DB if changed
          if (JSON.stringify(prevArr) !== JSON.stringify(updatedArr)) {
            await message.update({ deletedBy: JSON.stringify(updatedArr) });
            message._deletedByParsed = updatedArr;
            const receiverId = message.receiverId;
            await this.chatListManager.updateChatListAfterNewMessage(userId, receiverId);
          }

          socket.emit('messageDeleted', { messageId, userId });
        } catch (error) {
          logger.error('Error deleting message:', error);
        }
      });



      socket.on('clearChat', async ({ userId, otherUserId }) => {
        try {
          const messages = await Chat.findAll({
            where: {
              [Op.or]: [
                { senderId: userId, receiverId: otherUserId },
                { senderId: otherUserId, receiverId: userId },
              ],
            },
          });

          let allMessagesCleared = true;

          for (const message of messages) {
            const deletedBy = getParsedDeletedBy(message);

            const updatedSet = new Set(deletedBy);
            updatedSet.add(userId);
            if (deletedBy.includes(otherUserId)) updatedSet.add(otherUserId);

            const updatedArr = Array.from(updatedSet);
            // Batch DB call only once per message
            await message.update({ deletedBy: JSON.stringify(updatedArr) });

            // update cache
            message._deletedByParsed = updatedArr;

            if (updatedSet.size !== 2) {
              allMessagesCleared = false;
            } else {
              logger.info(`Message deleted by both users: ${message.id}`);
            }
          }

          socket.emit('chatCleared', { userId, otherUserId, allMessagesCleared });
          await this.chatListManager.updateChatListAfterNewMessage(userId, otherUserId);
        } catch (error) {
          logger.error('Error clearing chat:', error);
        }
      });


      // socket.on('toggleBlockUser', async ({ userId, otherUserId }) => {
      //   try {
      //     // Check if the user is already blocked
      //     const blockEntry = await Block.findOne({
      //       where: {
      //         myId: userId,
      //         hisId: otherUserId,
      //       },
      //     });

      //     if (blockEntry) {
      //       // User is already blocked, so unblock them
      //       await Block.destroy({
      //         where: {
      //           myId: userId,
      //           hisId: otherUserId,
      //         },
      //       });

      //       // Notify both users about the unblocking
      //       socket.emit('userUnblocked', { userId: otherUserId });
      //       this.io.to(otherUserId.toString()).emit('userUnblocked', { userId });
      //       logger.info(`User ${userId} has unblocked user ${otherUserId}.`);
      //     } else {
      //       // User is not blocked, so block them
      //       await Block.create({ myId: userId, hisId: otherUserId });

      //       // Notify both users about the blocking
      //       socket.emit('userBlocked', { userId: otherUserId });
      //       this.io.to(otherUserId.toString()).emit('userBlocked', { userId });
      //       logger.info(`User ${userId} has blocked user ${otherUserId}.`);
      //     }
      //   } catch (error) {
      //     logger.error('Error toggling block status:', error);
      //   }
      // });







      // socket.on('blockUser', async ({ userId, otherUserId }) => {
      //   try {
      //     // Create a block entry in the database
      //     await Block.create({ myId: userId, hisId: otherUserId });

      //     // Notify both users about the block action
      //     socket.emit('userBlocked', { blockedUserId: otherUserId, message: 'You have blocked this user.' });
      //     socket.to(otherUserId.toString()).emit('blockedByUser', { blockingUserId: userId, message: 'This user has blocked you.' });

      //     logger.info(`User with ID ${userId} blocked user with ID ${otherUserId}.`);
      //   } catch (error) {
      //     logger.error('Error blocking user:', error);
      //   }
      // });

      //       // Handle socket disconnection
      //       socket.on('disconnect', () => {
      //         logger.info('User disconnected with socket ID:', socket.id);
      //       });
      //     });
      //   }
      // }


      const getBlockStatus = async (userId, otherUserId) => {
        const meBlocked = !!(await Block.findOne({
          where: { myId: userId, hisId: otherUserId },
        }));

        const otherBlocked = !!(await Block.findOne({
          where: { myId: otherUserId, hisId: userId },
        }));

        return { meBlocked, otherBlocked };
      };

      // Event to toggle the block/unblock status
      socket.on('toggleBlockUser', async ({ userId, otherUserId }) => {
        try {
          // Check if a block entry already exists
          const blockEntry = await Block.findOne({
            where: { myId: userId, hisId: otherUserId },
          });

          if (blockEntry) {
            // If user is already blocked, unblock them
            await Block.destroy({ where: { myId: userId, hisId: otherUserId } });
            logger.info(`User ${userId} has unblocked user ${otherUserId}.`);
          } else {
            // If user is not blocked, block them
            await Block.create({ myId: userId, hisId: otherUserId });
            logger.info(`User ${userId} has blocked user ${otherUserId}.`);
          }

          // Fetch the updated block statuses
          const { meBlocked, otherBlocked } = await getBlockStatus(userId, otherUserId);

          // Emit updated block statuses to both users
          sendBlockStatusUpdate(socket, userId, otherUserId, meBlocked, otherBlocked);
        } catch (error) {
          logger.error('Error toggling block status:', error);
        }
      });

      // Event to fetch block status
      socket.on('getBlockStatus', async ({ userId, otherUserId }) => {
        try {
          // Fetch the block statuses
          const { meBlocked, otherBlocked } = await getBlockStatus(userId, otherUserId);

          // Send the block status back to the requesting user
          socket.emit('blockStatusUpdated', { meBlocked, otherBlocked });
        } catch (error) {
          logger.error('Error fetching block status:', error);
        }
      });

      // Event to block a user directly
      socket.on('blockUser', async ({ userId, otherUserId }) => {
        try {
          // Create a block entry
          await Block.create({ myId: userId, hisId: otherUserId });
          logger.info(`User ${userId} has blocked user ${otherUserId}.`);

          // Fetch the updated block statuses
          const { meBlocked, otherBlocked } = await getBlockStatus(userId, otherUserId);

          // Emit updated block statuses to both users
          sendBlockStatusUpdate(socket, userId, otherUserId, meBlocked, otherBlocked);
        } catch (error) {
          logger.error('Error blocking user:', error);
        }
      });

      // Helper function to send block status updates
      const sendBlockStatusUpdate = (socket, userId, otherUserId, meBlocked, otherBlocked) => {
        try {
          // Notify the user who performed the action
          socket.emit('blockStatusUpdated', { meBlocked, otherBlocked });

          // Notify the other user involved
          socket.to(otherUserId.toString()).emit('blockStatusUpdated', {
            meBlocked: otherBlocked, // Reverse statuses for the other user
            otherBlocked: meBlocked,
          });
        } catch (error) {
          logger.error('Error sending block status update:', error);
        }
      };

      socket.on('getOnlineUsers', async () => {
        try {
          const onlineUserIds = Array.from(this.connectedUsers.keys());

          const users = await User.findAll({
            where: { id: onlineUserIds },
            attributes: { exclude: ['password'] }
          });

          socket.emit('onlineUsers', users);
        } catch (error) {
          logger.error('Error fetching online users:', error);
          socket.emit('error', { message: 'Failed to fetch online users.' });
        }
      });


      socket.on('disconnect', async () => {
        const userId = [...this.connectedUsers.entries()].find(([_, sId]) => sId === socket.id)?.[0];

        // In disconnect event:
        if (userId) {
          this.connectedUsers.delete(userId);

          await User.update(
            { isOnline: false, lastSeen: new Date() },
            { where: { id: userId } }
          );

          this.io.of('/').emit('otherUserInfo', {
            user: await User.findByPk(userId, {
              attributes: { exclude: ['password'] }
            })
          });

          // 👇 Remove this line unless you store receiverId somewhere safely
          // await this.chatListManager.updateChatListAfterNewMessage(userId, receiverId);

          this.io.of('/').emit('userOffline', { userId });
          logger.info('User disconnected with user:', userId);
        }

        logger.info('User disconnected with socket ID:', socket.id);
      });
    });
  }
}
module.exports = ChatController;
