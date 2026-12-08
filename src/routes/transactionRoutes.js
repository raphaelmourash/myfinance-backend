const express = require('express');
const ctrl = require('../controllers/transactionController');

const router = express.Router();

router.get('/', ctrl.getTransactions);
router.get('/:id', ctrl.getTransaction);
router.post('/', ctrl.postTransaction);
router.patch('/:id/pay', ctrl.patchPayTransaction);
router.patch('/:id/cancel', ctrl.patchCancelTransaction);

module.exports = router;
