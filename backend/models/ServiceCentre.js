const mongoose = require('mongoose');

const ServiceCentreSchema = new mongoose.Schema(
  {
    serviceProvider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceProvider',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Service Centre name is required'],
      trim: true,
    },
    branchCode: {
      type: String,
      trim: true,
      default: 'MAIN',
    },
    category: {
      type: String,
      enum: ['hospital', 'bank', 'government', 'salon', 'service_center', 'other'],
      required: [true, 'Category is required'],
    },
    address: {
      street: { type: String, default: '' },
      city: { type: String, required: [true, 'City is required'], trim: true },
      state: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'India' },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        default: [77.5946, 12.9716], // Default coordinates e.g. Bengaluru
      },
    },
    contactPhone: {
      type: String,
      default: '',
    },
    contactEmail: {
      type: String,
      default: '',
    },
    operatingHours: {
      monday: { open: { type: String, default: '09:00' }, close: { type: String, default: '17:00' }, isClosed: { type: Boolean, default: false } },
      tuesday: { open: { type: String, default: '09:00' }, close: { type: String, default: '17:00' }, isClosed: { type: Boolean, default: false } },
      wednesday: { open: { type: String, default: '09:00' }, close: { type: String, default: '17:00' }, isClosed: { type: Boolean, default: false } },
      thursday: { open: { type: String, default: '09:00' }, close: { type: String, default: '17:00' }, isClosed: { type: Boolean, default: false } },
      friday: { open: { type: String, default: '09:00' }, close: { type: String, default: '17:00' }, isClosed: { type: Boolean, default: false } },
      saturday: { open: { type: String, default: '09:00' }, close: { type: String, default: '14:00' }, isClosed: { type: Boolean, default: false } },
      sunday: { open: { type: String, default: '09:00' }, close: { type: String, default: '14:00' }, isClosed: { type: Boolean, default: true } },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    averageRating: {
      type: Number,
      default: 0,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere index for location-based / nearby geo-queries
ServiceCentreSchema.index({ location: '2dsphere' });
ServiceCentreSchema.index({ category: 1, 'address.city': 1 });

module.exports = mongoose.model('ServiceCentre', ServiceCentreSchema);
