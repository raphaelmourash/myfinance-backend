const { Op } = require('sequelize');
const { Budget, Category, Transaction } = require('../models');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function toCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw buildError('Valor do orçamento deve ser maior que zero.', 400);
  }
  return Math.round(num * 100);
}

function toSignedCents(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents) {
  return (cents / 100).toFixed(2);
}

function getMonthBounds(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12) {
    throw buildError('Mês e ano inválidos.', 400);
  }
  const startDate = `${y}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { startDate, endDate };
}

async function listBudgets(userId, query = {}) {
  const now = new Date();
  const month = query.month ? Number(query.month) : now.getMonth() + 1;
  const year = query.year ? Number(query.year) : now.getFullYear();
  const { startDate, endDate } = getMonthBounds(year, month);

  const [budgets, expenses] = await Promise.all([
    Budget.findAll({
      where: { userId, month, year },
      include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'type', 'color', 'icon'] }],
      order: [['id', 'ASC']],
    }),
    Transaction.findAll({
      where: {
        userId,
        type: 'expense',
        status: 'paid',
        transactionDate: { [Op.between]: [startDate, endDate] },
      },
    }),
  ]);

  const spentByCategory = new Map();
  for (const tx of expenses) {
    const prev = spentByCategory.get(tx.categoryId) || 0;
    spentByCategory.set(tx.categoryId, prev + Math.abs(toSignedCents(tx.amount)));
  }

  return budgets.map((b) => {
    const plain = b.toJSON();
    const limitCents = toSignedCents(plain.amountLimit);
    const spentCents = spentByCategory.get(plain.categoryId) || 0;
    const remainingCents = limitCents - spentCents;
    const usagePercent = limitCents > 0 ? Number(((spentCents / limitCents) * 100).toFixed(2)) : 0;
    const exceeded = spentCents > limitCents;
    const alert80 = usagePercent >= 80;

    return {
      ...plain,
      spentAmount: fromCents(spentCents),
      remainingAmount: fromCents(remainingCents),
      usagePercent,
      alert80,
      exceeded,
      alertMessage: exceeded
        ? 'Limite do orçamento ultrapassado.'
        : alert80
        ? 'Atenção: você atingiu 80% ou mais do limite mensal.'
        : null,
    };
  });
}

async function upsertBudget(userId, payload) {
  const { categoryId, month, year, amountLimit } = payload;
  if (!categoryId || !month || !year) {
    throw buildError('categoryId, month e year são obrigatórios.', 400);
  }
  getMonthBounds(year, month);
  const limitCents = toCents(amountLimit);

  const category = await Category.findByPk(categoryId);
  if (!category) throw buildError('Categoria não encontrada.', 404);
  if (!category.isDefault && category.userId !== userId) {
    throw buildError('Categoria não pertence ao usuário.', 403);
  }
  if (category.status && category.status !== 'active') {
    throw buildError('Categoria desativada não pode receber orçamento.', 400);
  }
  if (category.type && category.type !== 'expense') {
    throw buildError('Orçamento mensal só pode ser criado para categorias de despesa.', 400);
  }

  const [budget] = await Budget.findOrCreate({
    where: { userId, categoryId: Number(categoryId), month: Number(month), year: Number(year) },
    defaults: {
      userId,
      categoryId: Number(categoryId),
      month: Number(month),
      year: Number(year),
      amountLimit: fromCents(limitCents),
    },
  });

  budget.amountLimit = fromCents(limitCents);
  await budget.save();
  return budget;
}

async function updateBudget(userId, budgetId, payload) {
  const budget = await Budget.findOne({ where: { id: budgetId, userId } });
  if (!budget) throw buildError('Orçamento não encontrado.', 404);
  if (payload.amountLimit !== undefined) {
    budget.amountLimit = fromCents(toCents(payload.amountLimit));
  }
  await budget.save();
  return budget;
}

async function deleteBudget(userId, budgetId) {
  const budget = await Budget.findOne({ where: { id: budgetId, userId } });
  if (!budget) throw buildError('Orçamento não encontrado.', 404);
  await budget.destroy();
  return { deleted: true, id: budgetId };
}

module.exports = {
  listBudgets,
  upsertBudget,
  updateBudget,
  deleteBudget,
};