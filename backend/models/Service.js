const mongoose = require('mongoose');

const ServiceSchema = new mongoose.Schema(
  {
    serviceCentre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCentre',
      required: true,
    },
    serviceProvider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceProvider',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Service code is required (e.g. GEN, CARD, CASH)'],
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      default: 'General',
    },
    estimatedDurationMinutes: {
      type: Number,
      required: [true, 'Estimated duration in minutes is required'],
      default: 15,
      min: [1, 'Duration must be at least 1 minute'],
    },
    maxDailyTokens: {
      type: Number,
      default: 100,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    allowMultipleActiveBookings: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

ServiceSchema.index({ serviceCentre: 1, code: 1 }, { unique: true });

module.exports = mongoose.model('Service', ServiceSchema);
