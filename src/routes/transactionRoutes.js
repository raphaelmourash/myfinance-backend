const { Router } = require('express');
const transactionController = require('../controllers/transactionController');

const router = Router();

router.get('/', transactionController.index);
router.get('/:id', transactionController.show);
router.post('/', transactionController.store);
router.patch('/:id/cancel', transactionController.cancel);

module.exports = router;