const { Sequelize } = require('sequelize');
require('dotenv').config();

const useSSL = process.env.DB_SSL === 'true';

const dbConfig = {
username: process.env.DB_USER,
password: process.env.DB_PASSWORD,
database: process.env.DB_NAME,
host: process.env.DB_HOST,
port: Number(process.env.DB_PORT) || 5432,
dialect: 'postgres',
dialectOptions: useSSL
? {
    ssl: {
      require: true,
      rejectUnauthorized: false,
    },
  }
: {},
logging: false,
};

const sequelize = new Sequelize(
dbConfig.database,
dbConfig.username,
dbConfig.password,
dbConfig
);

module.exports = sequelize;
module.exports.development = dbConfig;
module.exports.test = dbConfig;
module.exports.production = dbConfig;
