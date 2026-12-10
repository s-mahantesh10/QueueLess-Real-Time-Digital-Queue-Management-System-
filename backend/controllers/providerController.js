const {
  ServiceProvider,
  ServiceCentre,
  Service,
  Counter,
  Token,
} = require('../models');
const { getTodayDateString } = require('../services/queueService');

// @desc    Get service provider profile & status
// @route   GET /api/provider/profile
// @access  Private (Service Provider)
exports.getProviderProfile = async (req, res, next) => {
  try {
    const provider = await ServiceProvider.findOne({ user: req.user._id });

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Service Provider profile not found.',
      });
    }

    res.status(200).json({
      success: true,
      data: provider,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update service provider profile
// @route   PUT /api/provider/profile
// @access  Private (Service Provider)
exports.updateProviderProfile = async (req, res, next) => {
  try {
    const provider = await ServiceProvider.findOne({ user: req.user._id });

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Service Provider profile not found.',
      });
    }

    const {
      organizationName,
      category,
      registrationNumber,
      taxOrLicenseNumber,
      description,
      contactEmail,
      contactPhone,
      website,
    } = req.body;

    if (organizationName) provider.organizationName = organizationName;
    if (category) provider.category = category;
    if (registrationNumber !== undefined) provider.registrationNumber = registrationNumber;
    if (taxOrLicenseNumber !== undefined) provider.taxOrLicenseNumber = taxOrLicenseNumber;
    if (description !== undefined) provider.description = description;
    if (contactEmail !== undefined) provider.contactEmail = contactEmail;
    if (contactPhone !== undefined) provider.contactPhone = contactPhone;
    if (website !== undefined) provider.website = website;

    await provider.save();

    res.status(200).json({
      success: true,
      message: 'Provider profile updated successfully.',
      data: provider,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload organization logo
// @route   POST /api/provider/upload-logo
// @access  Private (Service Provider)
exports.uploadLogo = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload an image file.',
      });
    }

    const provider = await ServiceProvider.findOne({ user: req.user._id });
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found' });
    }

    const logoUrl = `/uploads/${req.file.filename}`;
    provider.logoUrl = logoUrl;
    await provider.save();

    res.status(200).json({
      success: true,
      message: 'Logo uploaded successfully.',
      logoUrl,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get provider service centres (branches)
// @route   GET /api/provider/centres
// @access  Private (Approved Provider)
exports.getProviderCentres = async (req, res, next) => {
  try {
    const centres = await ServiceCentre.find({
      serviceProvider: req.serviceProvider._id,
    });

    res.status(200).json({
      success: true,
      data: centres,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new service centre / branch
// @route   POST /api/provider/centres
// @access  Private (Approved Provider)
exports.createServiceCentre = async (req, res, next) => {
  try {
    const {
      name,
      branchCode,
      category,
      address,
      coordinates, // [longitude, latitude]
      contactPhone,
      contactEmail,
      operatingHours,
    } = req.body;

    const newCentre = await ServiceCentre.create({
      serviceProvider: req.serviceProvider._id,
      name,
      branchCode: (branchCode || 'MAIN').toUpperCase(),
      category: category || req.serviceProvider.category,
      address: address || {},
      location: {
        type: 'Point',
        coordinates:
          coordinates && coordinates.length === 2
            ? [parseFloat(coordinates[0]), parseFloat(coordinates[1])]
            : [77.5946, 12.9716],
      },
      contactPhone: contactPhone || req.serviceProvider.contactPhone,
      contactEmail: contactEmail || req.serviceProvider.contactEmail,
      operatingHours: operatingHours || undefined,
    });

    res.status(201).json({
      success: true,
      message: 'Service centre branch created successfully.',
      data: newCentre,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a service centre
// @route   PUT /api/provider/centres/:id
// @access  Private (Approved Provider)
exports.updateServiceCentre = async (req, res, next) => {
  try {
    const centre = await ServiceCentre.findOne({
      _id: req.params.id,
      serviceProvider: req.serviceProvider._id,
    });

    if (!centre) {
      return res.status(404).json({
        success: false,
        message: 'Service centre not found or unauthorized.',
      });
    }

    const {
      name,
      branchCode,
      category,
      address,
      coordinates,
      contactPhone,
      contactEmail,
      operatingHours,
      isActive,
    } = req.body;

    if (name) centre.name = name;
    if (branchCode) centre.branchCode = branchCode.toUpperCase();
    if (category) centre.category = category;
    if (address) centre.address = { ...centre.address, ...address };
    if (coordinates && coordinates.length === 2) {
      centre.location = {
        type: 'Point',
        coordinates: [parseFloat(coordinates[0]), parseFloat(coordinates[1])],
      };
    }
    if (contactPhone !== undefined) centre.contactPhone = contactPhone;
    if (contactEmail !== undefined) centre.contactEmail = contactEmail;
    if (operatingHours) centre.operatingHours = operatingHours;
    if (isActive !== undefined) centre.isActive = isActive;

    await centre.save();

    res.status(200).json({
      success: true,
      message: 'Service centre updated successfully.',
      data: centre,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get services for provider centres
// @route   GET /api/provider/services
// @access  Private (Approved Provider)
exports.getProviderServices = async (req, res, next) => {
  try {
    const { centreId } = req.query;
    const query = { serviceProvider: req.serviceProvider._id };
    if (centreId) query.serviceCentre = centreId;

    const services = await Service.find(query).populate('serviceCentre', 'name branchCode');

    res.status(200).json({
      success: true,
      data: services,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new service
// @route   POST /api/provider/services
// @access  Private (Approved Provider)
exports.createService = async (req, res, next) => {
  try {
    const {
      serviceCentreId,
      name,
      code,
      description,
      category,
      estimatedDurationMinutes,
      maxDailyTokens,
      allowMultipleActiveBookings,
    } = req.body;

    // Verify service centre belongs to this provider
    const centre = await ServiceCentre.findOne({
      _id: serviceCentreId,
      serviceProvider: req.serviceProvider._id,
    });

    if (!centre) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service centre specified.',
      });
    }

    const serviceCode = code ? code.toUpperCase().trim() : name.slice(0, 4).toUpperCase();

    // Check code uniqueness within this centre
    const existingCode = await Service.findOne({
      serviceCentre: serviceCentreId,
      code: serviceCode,
    });

    if (existingCode) {
      return res.status(400).json({
        success: false,
        message: `Service code '${serviceCode}' already exists for this centre.`,
      });
    }

    const service = await Service.create({
      serviceCentre: serviceCentreId,
      serviceProvider: req.serviceProvider._id,
      name,
      code: serviceCode,
      description: description || '',
      category: category || centre.category,
      estimatedDurationMinutes: Number(estimatedDurationMinutes) || 15,
      maxDailyTokens: Number(maxDailyTokens) || 100,
      allowMultipleActiveBookings: Boolean(allowMultipleActiveBookings),
    });

    res.status(201).json({
      success: true,
      message: 'Service created successfully.',
      data: service,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a service
// @route   PUT /api/provider/services/:id
// @access  Private (Approved Provider)
exports.updateService = async (req, res, next) => {
  try {
    const service = await Service.findOne({
      _id: req.params.id,
      serviceProvider: req.serviceProvider._id,
    });

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found or unauthorized.',
      });
    }

    const {
      name,
      code,
      description,
      category,
      estimatedDurationMinutes,
      maxDailyTokens,
      isActive,
      allowMultipleActiveBookings,
    } = req.body;

    if (name) service.name = name;
    if (code) service.code = code.toUpperCase().trim();
    if (description !== undefined) service.description = description;
    if (category) service.category = category;
    if (estimatedDurationMinutes !== undefined)
      service.estimatedDurationMinutes = Number(estimatedDurationMinutes);
    if (maxDailyTokens !== undefined) service.maxDailyTokens = Number(maxDailyTokens);
    if (isActive !== undefined) service.isActive = isActive;
    if (allowMultipleActiveBookings !== undefined)
      service.allowMultipleActiveBookings = allowMultipleActiveBookings;

    await service.save();

    res.status(200).json({
      success: true,
      message: 'Service updated successfully.',
      data: service,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get counters for provider centre
// @route   GET /api/provider/counters
// @access  Private (Approved Provider)
exports.getProviderCounters = async (req, res, next) => {
  try {
    const { centreId } = req.query;

    const centres = await ServiceCentre.find({
      serviceProvider: req.serviceProvider._id,
    }).select('_id');
    const centreIds = centres.map((c) => c._id);

    const query = { serviceCentre: { $in: centreIds } };
    if (centreId) query.serviceCentre = centreId;

    const counters = await Counter.find(query)
      .populate('serviceCentre', 'name branchCode')
      .populate('assignedServices', 'name code')
      .populate({
        path: 'currentServingToken',
        populate: [
          { path: 'user', select: 'name email phoneNumber' },
          { path: 'service', select: 'name code' },
        ],
      });

    res.status(200).json({
      success: true,
      data: counters,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new counter
// @route   POST /api/provider/counters
// @access  Private (Approved Provider)
exports.createCounter = async (req, res, next) => {
  try {
    const { serviceCentreId, counterNumber, counterName, assignedServices, staffName } =
      req.body;

    // Verify centre belongs to provider
    const centre = await ServiceCentre.findOne({
      _id: serviceCentreId,
      serviceProvider: req.serviceProvider._id,
    });

    if (!centre) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service centre specified.',
      });
    }

    const existingCounter = await Counter.findOne({
      serviceCentre: serviceCentreId,
      counterNumber: Number(counterNumber),
    });

    if (existingCounter) {
      return res.status(400).json({
        success: false,
        message: `Counter #${counterNumber} already exists at this branch.`,
      });
    }

    const counter = await Counter.create({
      serviceCentre: serviceCentreId,
      counterNumber: Number(counterNumber),
      counterName: counterName || `Counter ${counterNumber}`,
      assignedServices: assignedServices || [],
      staffName: staffName || '',
      status: 'active',
    });

    res.status(201).json({
      success: true,
      message: 'Counter created successfully.',
      data: counter,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update counter details or status (active, paused, closed)
// @route   PUT /api/provider/counters/:id
// @access  Private (Approved Provider)
exports.updateCounter = async (req, res, next) => {
  try {
    const counter = await Counter.findById(req.params.id);
    if (!counter) {
      return res.status(404).json({ success: false, message: 'Counter not found' });
    }

    const centre = await ServiceCentre.findOne({
      _id: counter.serviceCentre,
      serviceProvider: req.serviceProvider._id,
    });

    if (!centre) {
      return res.status(403).json({ success: false, message: 'Unauthorized.' });
    }

    const { counterName, assignedServices, status, staffName } = req.body;

    if (counterName) counter.counterName = counterName;
    if (assignedServices) counter.assignedServices = assignedServices;
    if (status) counter.status = status;
    if (staffName !== undefined) counter.staffName = staffName;

    await counter.save();

    res.status(200).json({
      success: true,
      message: 'Counter updated successfully.',
      data: counter,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get provider analytics and daily/monthly stats
// @route   GET /api/provider/stats
// @access  Private (Approved Provider)
exports.getProviderStats = async (req, res, next) => {
  try {
    const centres = await ServiceCentre.find({
      serviceProvider: req.serviceProvider._id,
    }).select('_id');
    const centreIds = centres.map((c) => c._id);

    const today = getTodayDateString();

    const [
      todayWaiting,
      todayServing,
      todayCompleted,
      todaySkipped,
      todayCancelled,
      totalServedLifetime,
      totalCounters,
      totalServices,
    ] = await Promise.all([
      Token.countDocuments({ serviceCentre: { $in: centreIds }, dateString: today, status: 'waiting' }),
      Token.countDocuments({ serviceCentre: { $in: centreIds }, dateString: today, status: { $in: ['calling', 'serving'] } }),
      Token.countDocuments({ serviceCentre: { $in: centreIds }, dateString: today, status: 'completed' }),
      Token.countDocuments({ serviceCentre: { $in: centreIds }, dateString: today, status: 'skipped' }),
      Token.countDocuments({ serviceCentre: { $in: centreIds }, dateString: today, status: 'cancelled' }),
      Token.countDocuments({ serviceCentre: { $in: centreIds }, status: 'completed' }),
      Counter.countDocuments({ serviceCentre: { $in: centreIds } }),
      Service.countDocuments({ serviceCentre: { $in: centreIds } }),
    ]);

    // Calculate recent tokens for quick overview
    const recentTokens = await Token.find({ serviceCentre: { $in: centreIds }, dateString: today })
      .populate('service', 'name code')
      .populate('user', 'name phoneNumber')
      .populate('counter', 'counterNumber counterName')
      .sort({ updatedAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      data: {
        today: {
          waiting: todayWaiting,
          serving: todayServing,
          completed: todayCompleted,
          skipped: todaySkipped,
          cancelled: todayCancelled,
          totalToday: todayWaiting + todayServing + todayCompleted + todaySkipped + todayCancelled,
        },
        lifetime: {
          totalServed: totalServedLifetime,
          totalCounters,
          totalServices,
          totalCentres: centreIds.length,
        },
        recentTokens,
      },
    });
  } catch (error) {
    next(error);
  }
};
