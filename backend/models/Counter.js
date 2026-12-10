const mongoose = require('mongoose');

const CounterSchema = new mongoose.Schema(
  {
    serviceCentre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCentre',
      required: true,
    },
    counterNumber: {
      type: Number,
      required: [true, 'Counter number is required'],
    },
    counterName: {
      type: String,
      required: [true, 'Counter name is required'],
      trim: true,
    },
    assignedServices: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service',
      },
    ],
    status: {
      type: String,
      enum: ['active', 'closed', 'paused'],
      default: 'active',
    },
    currentServingToken: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Token',
      default: null,
    },
    staffName: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

CounterSchema.index({ serviceCentre: 1, counterNumber: 1 }, { unique: true });

module.exports = mongoose.model('Counter', CounterSchema);
