const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Doctor = sequelize.define('Doctor', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  userId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  specialty: { type: DataTypes.STRING },
  rating: { type: DataTypes.FLOAT, defaultValue: 4.5 },
  location: { type: DataTypes.STRING },
  consultationFee: { type: DataTypes.FLOAT, defaultValue: 500 },
  available: { type: DataTypes.BOOLEAN, defaultValue: true },
}, {
  tableName: 'doctors',
  timestamps: false,
});

module.exports = Doctor;