const express = require('express');
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/register', ctrl.register);
router.post('/login', ctrl.login);
router.post('/forgot-password', ctrl.forgotPassword);
router.post('/reset-password', ctrl.resetPassword);
router.get('/me', authenticate, ctrl.me);
router.patch('/me', authenticate, ctrl.updateMe);
router.put('/me', authenticate, ctrl.updateMe);
router.patch('/password', authenticate, ctrl.updatePassword);
router.put('/password', authenticate, ctrl.updatePassword);
router.delete('/account', authenticate, ctrl.deleteAccount);

module.exports = router;
