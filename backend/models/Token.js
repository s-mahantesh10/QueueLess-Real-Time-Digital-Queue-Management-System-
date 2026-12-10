const mongoose = require('mongoose');

const TokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true, // e.g. "MAIN-CARD-001"
      trim: true,
    },
    tokenSequence: {
      type: Number,
      required: true,
    },
    serviceCentre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCentre',
      required: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    counter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Counter',
      default: null,
    },
    status: {
      type: String,
      enum: ['waiting', 'calling', 'called', 'serving', 'completed', 'cancelled', 'skipped'],
      default: 'waiting',
    },
    dateString: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    bookingTime: {
      type: Date,
      default: Date.now,
    },
    calledTime: {
      type: Date,
      default: null,
    },
    serviceStartTime: {
      type: Date,
      default: null,
    },
    completedTime: {
      type: Date,
      default: null,
    },
    cancelledTime: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      default: '',
    },
    qrCodeDataUrl: {
      type: String, // Base64 data URL for instant offline or mobile scanning
      default: '',
    },
    estimatedWaitMinutes: {
      type: Number,
      default: 0,
    },
    queuePosition: {
      type: Number,
      default: 1,
    },
    isNotifiedApproaching: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

TokenSchema.index({ serviceCentre: 1, service: 1, dateString: 1, status: 1 });
TokenSchema.index({ user: 1, status: 1 });
TokenSchema.index({ tokenNumber: 1, serviceCentre: 1, dateString: 1 });

module.exports = mongoose.model('Token', TokenSchema);
