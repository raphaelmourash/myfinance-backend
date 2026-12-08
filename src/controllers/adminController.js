const { User, Category, Account, Goal } = require('../models');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function handleError(res, err) {
  const status = err.statusCode || 500;
  return res.status(status).json({ error: err.message || 'Erro interno do servidor.' });
}

async function getUsers(req, res) {
  try {
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'phone', 'birthDate', 'role', 'status', 'createdAt', 'updatedAt'],
      order: [['id', 'ASC']],
    });
    return res.json(users);
  } catch (err) {
    return handleError(res, err);
  }
}

async function updateUserStatus(req, res) {
  try {
    const userId = Number(req.params.id);
    const { status } = req.body;
    if (!['active', 'inactive', 'blocked'].includes(status)) {
      throw buildError('Status inválido. Use active, inactive ou blocked.', 400);
    }

    const user = await User.findByPk(userId, {
      attributes: ['id', 'name', 'email', 'role', 'status', 'updatedAt'],
    });
    if (!user) throw buildError('Usuário não encontrado.', 404);

    user.status = status;
    await user.save();
    return res.json(user);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getPlatformStats(req, res) {
  try {
    const [totalUsers, activeUsers, totalAccounts, totalGoals, defaultCategories] = await Promise.all([
      User.count(),
      User.count({ where: { status: 'active' } }),
      Account.count(),
      Goal.count(),
      Category.count({ where: { isDefault: true } }),
    ]);

    return res.json({
      totalUsers,
      activeUsers,
      inactiveUsers: Math.max(0, totalUsers - activeUsers),
      totalAccounts,
      totalGoals,
      defaultCategories,
    });
  } catch (err) {
    return handleError(res, err);
  }
}

async function createDefaultCategory(req, res) {
  try {
    const { name, type, color = '#2563EB', icon = 'tag' } = req.body;
    if (!name || !String(name).trim()) {
      throw buildError('Nome da categoria é obrigatório.', 400);
    }
    if (!['income', 'expense'].includes(type)) {
      throw buildError('Tipo da categoria deve ser income ou expense.', 400);
    }

    const category = await Category.create({
      userId: null,
      name: String(name).trim(),
      type,
      color,
      icon,
      isDefault: true,
      status: 'active',
    });

    return res.status(201).json(category);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  getUsers,
  updateUserStatus,
  getPlatformStats,
  createDefaultCategory,
};
