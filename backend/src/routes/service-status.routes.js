const express = require('express');
const { protect, requirePinChangeComplete } = require('../middleware/auth.middleware');
const R = require('../utils/response');
const serviceStatus = require('../services/serviceStatus.service');

const router = express.Router();

router.use(protect);
router.use(requirePinChangeComplete);

router.get('/me', async (req, res, next) => {
  try {
    const data = await serviceStatus.getMyServiceStatus(req.user.cedula, {
      includePension: false,
      includeFinancial: true,
      includeDiscounts: true,
      includeServices: true,
      includeLoans: true,
      exposeDiscounts: false,
    });
    return R.ok(res, data, 'Estado de servicios consultado');
  } catch (err) {
    if (err.statusCode) return R.fail(res, err.message, err.statusCode);
    next(err);
  }
});

module.exports = router;
