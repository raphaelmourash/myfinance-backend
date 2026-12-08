const express = require('express');
const ctrl = require('../controllers/resourceController');

const router = express.Router();

router.get('/accounts', ctrl.getAccounts);
router.get('/accounts/:id', ctrl.getAccount);
router.get('/accounts/:id/balance', ctrl.getAccountBalance);
router.post('/accounts', ctrl.postAccount);
router.put('/accounts/:id', ctrl.patchAccount);
router.patch('/accounts/:id', ctrl.patchAccount);
router.delete('/accounts/:id', ctrl.deleteAccount);

router.get('/credit-cards', ctrl.getCreditCards);
router.post('/credit-cards', ctrl.postCreditCard);
router.put('/credit-cards/:id', ctrl.patchCreditCard);
router.patch('/credit-cards/:id', ctrl.patchCreditCard);
router.get('/credit-cards/:id/invoices', ctrl.getCardInvoices);
router.post('/credit-cards/:id/invoices/pay', ctrl.postPayCardInvoice);

router.get('/categories', ctrl.getCategories);
router.post('/categories', ctrl.postCategory);
router.put('/categories/:id', ctrl.patchCategory);
router.patch('/categories/:id', ctrl.patchCategory);
router.delete('/categories/:id', ctrl.deleteCategory);

module.exports = router;
