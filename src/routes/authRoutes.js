const express = require('express');
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/rateLimitMiddleware');
const {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
} = require('../validators/authValidator');

const router = express.Router();

const authSensitiveLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Muitas tentativas na autenticação. Aguarde alguns minutos.',
});

router.post('/register', authSensitiveLimiter, registerValidation, ctrl.register);
router.post('/login', authSensitiveLimiter, loginValidation, ctrl.login);
router.post('/forgot-password', authSensitiveLimiter, forgotPasswordValidation, ctrl.forgotPassword);
router.post('/reset-password', authSensitiveLimiter, resetPasswordValidation, ctrl.resetPassword);
router.get('/me', authenticate, ctrl.me);
router.patch('/me', authenticate, ctrl.updateMe);
router.put('/me', authenticate, ctrl.updateMe);
router.patch('/password', authenticate, ctrl.updatePassword);
router.put('/password', authenticate, ctrl.updatePassword);
router.delete('/account', authenticate, ctrl.deleteAccount);

module.exports = router;
