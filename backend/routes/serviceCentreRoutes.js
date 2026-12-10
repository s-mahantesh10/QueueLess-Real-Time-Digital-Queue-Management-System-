const express = require('express');
const router = express.Router();
const {
  getServiceCentres,
  getServiceCentreById,
  getFilterMeta,
} = require('../controllers/serviceCentreController');

router.get('/meta/filters', getFilterMeta);
router.get('/', getServiceCentres);
router.get('/:id', getServiceCentreById);

module.exports = router;
