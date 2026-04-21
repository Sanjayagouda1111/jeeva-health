module.exports = (sequelize, DataTypes) => {
  const Appointment = sequelize.define('Appointment', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    patientId: { type: DataTypes.INTEGER, allowNull: false },
    doctorId: { type: DataTypes.INTEGER, allowNull: true },
    patientName: { type: DataTypes.STRING, allowNull: false },
    patientAge: { type: DataTypes.INTEGER, allowNull: true },
    patientPhone: { type: DataTypes.STRING, allowNull: true },
    patientAddress: { type: DataTypes.TEXT, allowNull: false },
    disease: { type: DataTypes.TEXT, allowNull: false },
    symptoms: { type: DataTypes.TEXT, allowNull: true },
    preferredDate: { type: DataTypes.DATE, allowNull: true },
    preferredTime: { type: DataTypes.TIME, allowNull: true },
    proposedSlot: { type: DataTypes.DATE, allowNull: true },
    status: {
      type: DataTypes.ENUM('PENDING', 'ASSIGNED', 'SLOT_PROPOSED', 'AWAITING_PAYMENT', 'CONFIRMED', 'ONGOING', 'COMPLETED', 'CANCELLED'),
      defaultValue: 'PENDING'
    },
    amount: { type: DataTypes.DECIMAL(10, 2), defaultValue: 500 },
    paymentDone: { type: DataTypes.BOOLEAN, defaultValue: false },
    emergency: { type: DataTypes.BOOLEAN, defaultValue: false },
    feedback: { type: DataTypes.TEXT, allowNull: true },
    rating: { type: DataTypes.INTEGER, allowNull: true },
    cancellationReason: { type: DataTypes.TEXT, allowNull: true },
    cancelledBy: { type: DataTypes.STRING, allowNull: true },
    prescription: { type: DataTypes.JSON, allowNull: true },
    doctorNotes: { type: DataTypes.TEXT, allowNull: true },
    // Patient location fields
    patientLatitude: { type: DataTypes.FLOAT, allowNull: true },
    patientLongitude: { type: DataTypes.FLOAT, allowNull: true },
    // Live tracking fields
    doctorLatitude: { type: DataTypes.FLOAT, allowNull: true },
    doctorLongitude: { type: DataTypes.FLOAT, allowNull: true },
    lastLocationUpdate: { type: DataTypes.DATE, allowNull: true }
  }, {
    timestamps: true
  });

  Appointment.associate = (models) => {
    Appointment.belongsTo(models.User, { as: 'patient', foreignKey: 'patientId' });
    Appointment.belongsTo(models.User, { as: 'doctor', foreignKey: 'doctorId' });
  };

  return Appointment;
};