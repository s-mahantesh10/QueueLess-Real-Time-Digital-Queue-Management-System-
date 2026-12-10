const mongoose = require('mongoose');

// Used for atomic, concurrency-safe token sequence numbering per service centre + service + date
const TokenSequenceSchema = new mongoose.Schema(
  {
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
    dateString: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    lastSequence: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

TokenSequenceSchema.index(
  { serviceCentre: 1, service: 1, dateString: 1 },
  { unique: true }
);

module.exports = mongoose.model('TokenSequence', TokenSequenceSchema);
