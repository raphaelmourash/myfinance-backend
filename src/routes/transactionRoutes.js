const express = require('express');
const ctrl = require('../controllers/transactionController');

const router = express.Router();

router.get('/', ctrl.getTransactions);
router.get('/:id', ctrl.getTransaction);
router.post('/', ctrl.postTransaction);
router.patch('/:id', ctrl.patchTransaction);
router.patch('/:id/pay', ctrl.patchPayTransaction);
router.patch('/:id/cancel', ctrl.patchCancelTransaction);
router.delete('/:id', ctrl.deleteTransaction);

module.exports = router;
