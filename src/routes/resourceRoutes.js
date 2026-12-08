const express = require('express');
const ctrl = require('../controllers/resourceController');

const router = express.Router();

router.get('/accounts', ctrl.getAccounts);
router.post('/accounts', ctrl.postAccount);
router.patch('/accounts/:id', ctrl.patchAccount);

router.get('/credit-cards', ctrl.getCreditCards);
router.post('/credit-cards', ctrl.postCreditCard);
router.patch('/credit-cards/:id', ctrl.patchCreditCard);

router.get('/categories', ctrl.getCategories);
router.post('/categories', ctrl.postCategory);

module.exports = router;