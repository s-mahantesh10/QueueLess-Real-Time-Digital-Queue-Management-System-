const {
  ServiceCentre,
  Service,
  ServiceProvider,
  Feedback,
  Counter,
  Token,
} = require('../models');
const { getTodayDateString } = require('../services/queueService');

// Calculate distance in km between two GPS coordinates using Haversine formula
const calculateHaversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
};

// Check if a service centre is currently open based on operatingHours
const checkIsOpenNow = (operatingHours) => {
  if (!operatingHours) return true;
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const now = new Date();
  const currentDay = days[now.getDay()];
  const todaySchedule = operatingHours[currentDay];

  if (!todaySchedule || todaySchedule.isClosed) return false;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const parseTime = (t) => {
    if (!t) return null;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + (m || 0);
  };

  const openMinutes = parseTime(todaySchedule.open);
  const closeMinutes = parseTime(todaySchedule.close);

  if (openMinutes !== null && closeMinutes !== null) {
    return currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
  }
  return true;
};

// @desc    Get all service centres with filters, geo-distance, sorting & pagination
// @route   GET /api/service-centres
// @access  Public
exports.getServiceCentres = async (req, res, next) => {
  try {
    const {
      category,
      city,
      search,
      lat,
      lng,
      radiusKm = 100,
      openNow,
      sortBy = 'distance', // 'distance' | 'rating' | 'name'
      order = 'asc',
      page = 1,
      limit = 12,
    } = req.query;

    const query = { isActive: true };

    if (category && category !== 'all') {
      query.category = category.toLowerCase();
    }

    if (city && city !== 'all') {
      query['address.city'] = new RegExp(`^${city}$`, 'i');
    }

    if (search) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { 'address.city': searchRegex },
        { 'address.street': searchRegex },
        { 'address.state': searchRegex },
      ];
    }

    let centres = await ServiceCentre.find(query)
      .populate('serviceProvider', 'organizationName logoUrl approvalStatus')
      .lean();

    // Filter out centres whose service provider is not approved
    centres = centres.filter(
      (c) => c.serviceProvider && c.serviceProvider.approvalStatus === 'approved'
    );

    // Calculate distance and open state
    const userLat = lat ? parseFloat(lat) : null;
    const userLng = lng ? parseFloat(lng) : null;
    const hasCoordinates = userLat !== null && userLng !== null && !isNaN(userLat) && !isNaN(userLng);

    centres = centres.map((centre) => {
      let distanceKm = null;
      if (
        hasCoordinates &&
        centre.location &&
        centre.location.coordinates &&
        centre.location.coordinates.length === 2
      ) {
        const [cLng, cLat] = centre.location.coordinates;
        distanceKm = calculateHaversineDistance(userLat, userLng, cLat, cLng);
      }

      const isOpen = checkIsOpenNow(centre.operatingHours);

      return {
        ...centre,
        distanceKm,
        isOpenNow: isOpen,
      };
    });

    // Filter by radius if user provided GPS coordinates
    if (hasCoordinates && radiusKm) {
      const maxR = parseFloat(radiusKm);
      centres = centres.filter((c) => c.distanceKm === null || c.distanceKm <= maxR);
    }

    // Filter by openNow if requested
    if (openNow === 'true') {
      centres = centres.filter((c) => c.isOpenNow === true);
    }

    // Sorting
    centres.sort((a, b) => {
      if (sortBy === 'rating') {
        const rA = a.averageRating ?? 0;
        const rB = b.averageRating ?? 0;
        return order === 'asc' ? rA - rB : rB - rA;
      }
      if (sortBy === 'name') {
        return order === 'desc'
          ? b.name.localeCompare(a.name)
          : a.name.localeCompare(b.name);
      }
      // Default: distance
      const distA = a.distanceKm ?? 99999;
      const distB = b.distanceKm ?? 99999;
      return order === 'desc' ? distB - distA : distA - distB;
    });

    // Attach active services count to each centre
    const centreIds = centres.map((c) => c._id);
    const services = await Service.find({
      serviceCentre: { $in: centreIds },
      isActive: true,
    }).lean();

    const servicesByCentre = {};
    services.forEach((s) => {
      const cId = s.serviceCentre.toString();
      if (!servicesByCentre[cId]) servicesByCentre[cId] = [];
      servicesByCentre[cId].push(s);
    });

    const enrichedCentres = centres.map((c) => ({
      ...c,
      servicesCount: (servicesByCentre[c._id.toString()] || []).length,
      services: servicesByCentre[c._id.toString()] || [],
    }));

    // Pagination
    const totalCount = enrichedCentres.length;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 12;
    const startIndex = (pageNum - 1) * limitNum;
    const paginatedCentres = enrichedCentres.slice(startIndex, startIndex + limitNum);

    res.status(200).json({
      success: true,
      count: paginatedCentres.length,
      total: totalCount,
      page: pageNum,
      totalPages: Math.ceil(totalCount / limitNum),
      data: paginatedCentres,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single service centre by ID with available services, counters, reviews & live queue info
// @route   GET /api/service-centres/:id
// @access  Public
exports.getServiceCentreById = async (req, res, next) => {
  try {
    const centre = await ServiceCentre.findById(req.params.id)
      .populate('serviceProvider', 'organizationName logoUrl website description contactPhone contactEmail approvalStatus')
      .lean();

    if (!centre) {
      return res.status(404).json({
        success: false,
        message: 'Service centre not found',
      });
    }

    const today = getTodayDateString();

    // Query in parallel: services, counters, reviews, and queue counts
    const [services, counters, reviews, waitingCount, servingCount] = await Promise.all([
      Service.find({ serviceCentre: centre._id, isActive: true }).lean(),
      Counter.find({ serviceCentre: centre._id })
        .populate('assignedServices', 'name code')
        .lean(),
      Feedback.find({ serviceCentre: centre._id })
        .populate('user', 'name avatarUrl')
        .populate('service', 'name')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Token.countDocuments({
        serviceCentre: centre._id,
        dateString: today,
        status: 'waiting',
      }),
      Token.countDocuments({
        serviceCentre: centre._id,
        dateString: today,
        status: { $in: ['calling', 'serving'] },
      }),
    ]);

    const isOpenNow = checkIsOpenNow(centre.operatingHours);

    res.status(200).json({
      success: true,
      data: {
        ...centre,
        isOpenNow,
        services,
        counters,
        reviews,
        queueInfo: {
          waitingCount,
          servingCount,
          activeCountersCount: counters.filter((c) => c.status === 'active').length,
          totalCountersCount: counters.length,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get available cities and categories for filter dropdowns
// @route   GET /api/service-centres/meta/filters
// @access  Public
exports.getFilterMeta = async (req, res, next) => {
  try {
    const cities = await ServiceCentre.distinct('address.city', { isActive: true });
    const categories = [
      { id: 'hospital', label: 'Hospitals & Healthcare' },
      { id: 'bank', label: 'Banks & Financial Services' },
      { id: 'government', label: 'Government Offices & Utilities' },
      { id: 'salon', label: 'Salons & Wellness' },
      { id: 'service_center', label: 'Customer Service Centres' },
      { id: 'other', label: 'Other Services' },
    ];

    res.status(200).json({
      success: true,
      data: {
        cities: cities.filter(Boolean).sort(),
        categories,
      },
    });
  } catch (error) {
    next(error);
  }
};
