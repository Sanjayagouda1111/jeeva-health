
const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './database.sqlite',
  logging: console.log, // Set to false to disable logging
  define: {
    timestamps: true,
    underscored: false
  },
  retry: {
    max: 3
  }
});

module.exports = sequelize;