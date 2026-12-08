const express = require('express');
const ctrl = require('../controllers/adminController');
const { requireRole } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(requireRole('admin'));

router.get('/users', ctrl.getUsers);
router.patch('/users/:id/status', ctrl.updateUserStatus);
router.get('/stats', ctrl.getPlatformStats);
router.post('/categories/default', ctrl.createDefaultCategory);

module.exports = router;
