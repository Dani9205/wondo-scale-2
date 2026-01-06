const sequelize = require('../config/db');
const User = require('./User');
const Review = require('./Review');
const TravelingSchedule = require('./TravelingSchedule');
const Favourites = require('./Favourites');
const Language = require('./Language');
// Wallet
const Wallet = require('./Wallet');
const Payment = require('./payment');
//chat
const Chat = require('./Chat'); // Import Chat model
const Continent = require('./Continent');
const Country = require('./Country');
const City = require('./City');

// Define associations here for reviiews
User.hasMany(Review, { foreignKey: 'shopperId' });
Review.belongsTo(User, { foreignKey: 'shopperId' });


//shoper TravelingSchedule
User.hasMany(TravelingSchedule, { foreignKey: 'shopperId' });
TravelingSchedule.belongsTo(User, { foreignKey: 'shopperId' });


///FAv
User.hasMany(Favourites, { foreignKey: 'shopperId' });
Favourites.belongsTo(User, { foreignKey: 'shopperId' });

// Association with Language
User.hasMany(Language, { foreignKey: 'uid' });
Language.belongsTo(User, { foreignKey: 'uid' });



User.hasOne(Wallet, { foreignKey: "userId", as: "wallet" });
Wallet.belongsTo(User, { foreignKey: "userId", as: "user" });


Wallet.hasMany(Payment, { foreignKey: "walletId", as: "payments", });
Payment.belongsTo(Wallet, { foreignKey: "walletId", as: "wallet", });


// Define associations after models have been initialized
User.hasMany(Chat, { foreignKey: 'senderId', as: 'Sender' });
User.hasMany(Chat, { foreignKey: 'receiverId', as: 'Receiver' });
Chat.belongsTo(User, { foreignKey: 'senderId', as: 'Sender' });
Chat.belongsTo(User, { foreignKey: 'receiverId', as: 'Receiver' });

Continent.hasMany(Country, { as: "countries", foreignKey: "continentId" });
Country.belongsTo(Continent, { foreignKey: "continentId" });

Country.hasMany(City, { as: "cities", foreignKey: "countryId" });
City.belongsTo(Country, { foreignKey: "countryId" });


module.exports = { Wallet, Payment, User, Review, sequelize, TravelingSchedule, Favourites, Language, Chat };
