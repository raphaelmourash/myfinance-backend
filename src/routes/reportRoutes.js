const express = require('express');
const ctrl = require('../controllers/reportController');

const router = express.Router();

router.get('/income', ctrl.income);
router.get('/expenses', ctrl.expenses);
router.get('/cash-flow', ctrl.cashFlow);
router.get('/export/csv', ctrl.exportCsv);

module.exports = router;
