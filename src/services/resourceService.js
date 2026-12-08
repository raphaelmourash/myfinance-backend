const { Op } = require('sequelize');
const { Account, CreditCard, Category, Transaction } = require('../models');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function toMoneyString(value, fieldName, { allowZero = true } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num) || (!allowZero && num <= 0) || (allowZero && num < 0)) {
    throw buildError(`${fieldName} inválido.`, 400);
  }
  return (Math.round(num * 100) / 100).toFixed(2);
}

// --- ACCOUNTS ---
async function listAccounts(userId) {
  return Account.findAll({
    where: { userId },
    order: [['id', 'ASC']],
  });
}

async function getAccountById(userId, accountId) {
  const acc = await Account.findOne({ where: { id: accountId, userId } });
  if (!acc) throw buildError('Conta não encontrada.', 404);
  return acc;
}

async function getAccountBalance(userId, accountId) {
  const acc = await getAccountById(userId, accountId);
  return {
    accountId: acc.id,
    name: acc.name,
    type: acc.type,
    status: acc.status,
    currency: acc.currency,
    initialBalance: acc.initialBalance,
    currentBalance: acc.currentBalance,
  };
}

async function createAccount(userId, payload) {
  const { name, type = 'checking', initialBalance = '0.00', currency = 'BRL', status = 'active' } = payload;
  if (!name || !String(name).trim()) {
    throw buildError('Nome da conta é obrigatório.', 400);
  }
  const balanceStr = toMoneyString(initialBalance, 'Saldo inicial');
  return Account.create({
    userId,
    name: String(name).trim(),
    type,
    initialBalance: balanceStr,
    currentBalance: balanceStr,
    currency,
    status,
  });
}

async function updateAccount(userId, accountId, payload) {
  const acc = await getAccountById(userId, accountId);

  if (payload.name !== undefined) {
    if (!String(payload.name).trim()) throw buildError('Nome da conta é obrigatório.', 400);
    acc.name = String(payload.name).trim();
  }
  if (payload.type !== undefined) acc.type = payload.type;
  if (payload.status !== undefined) acc.status = payload.status;
  if (payload.currency !== undefined) acc.currency = payload.currency;

  await acc.save();
  return acc;
}

async function deleteAccount(userId, accountId) {
  const acc = await getAccountById(userId, accountId);
  const txCount = await Transaction.count({
    where: {
      userId,
      [Op.or]: [{ accountId: acc.id }, { destinationAccountId: acc.id }],
    },
  });

  if (txCount > 0) {
    throw buildError(
      'Conta possui lançamentos vinculados e não pode ser excluída definitivamente. Desative a conta (status: "inactive").',
      409
    );
  }

  await acc.destroy();
  return { deleted: true, id: acc.id };
}

// --- CREDIT CARDS ---
async function listCreditCards(userId) {
  return CreditCard.findAll({
    where: { userId },
    order: [['id', 'ASC']],
  });
}

async function createCreditCard(userId, payload) {
  const { name, creditLimit, availableLimit, closingDay = 1, dueDay = 10, status = 'active' } = payload;
  if (!name || !String(name).trim()) {
    throw buildError('Nome do cartão é obrigatório.', 400);
  }
  const limitStr = toMoneyString(creditLimit, 'Limite do cartão', { allowZero: false });
  const availStr =
    availableLimit !== undefined ? toMoneyString(availableLimit, 'Limite disponível') : limitStr;

  return CreditCard.create({
    userId,
    name: String(name).trim(),
    creditLimit: limitStr,
    availableLimit: availStr,
    closingDay: Number(closingDay),
    dueDay: Number(dueDay),
    status,
  });
}

async function updateCreditCard(userId, cardId, payload) {
  const card = await CreditCard.findOne({ where: { id: cardId, userId } });
  if (!card) throw buildError('Cartão de crédito não encontrado.', 404);

  if (payload.name !== undefined) card.name = String(payload.name).trim();
  if (payload.closingDay !== undefined) card.closingDay = Number(closingDay);
  if (payload.dueDay !== undefined) card.dueDay = Number(dueDay);
  if (payload.status !== undefined) card.status = payload.status;
  if (payload.creditLimit !== undefined) {
    const newLimitCents = Math.round(
      Number(toMoneyString(payload.creditLimit, 'Limite do cartão', { allowZero: false })) * 100
    );
    const oldLimitCents = Math.round(Number(card.creditLimit) * 100);
    const oldAvailCents = Math.round(Number(card.availableLimit) * 100);
    const nextAvailCents = oldAvailCents + (newLimitCents - oldLimitCents);
    if (nextAvailCents < 0) {
      throw buildError('Novo limite reduz o limite disponível abaixo de zero.', 422);
    }
    card.creditLimit = (newLimitCents / 100).toFixed(2);
    card.availableLimit = (nextAvailCents / 100).toFixed(2);
  }

  await card.save();
  return card;
}

// --- CATEGORIES ---
async function listCategories(userId) {
  return Category.findAll({
    where: {
      [Op.or]: [{ isDefault: true }, { userId }],
    },
    order: [['id', 'ASC']],
  });
}

async function createCategory(userId, payload) {
  const { name, type, color = null, icon = null, status = 'active' } = payload;
  if (!name || !String(name).trim()) {
    throw buildError('Nome da categoria é obrigatório.', 400);
  }
  if (!['income', 'expense'].includes(type)) {
    throw buildError('Tipo da categoria deve ser income ou expense.', 400);
  }
  return Category.create({
    userId,
    name: String(name).trim(),
    type,
    color,
    icon,
    status,
    isDefault: false,
  });
}

async function updateCategory(userId, categoryId, payload) {
  const cat = await Category.findByPk(categoryId);
  if (!cat) throw buildError('Categoria não encontrada.', 404);
  if (cat.isDefault) {
    throw buildError('Categorias padrão não podem ser alteradas pelo usuário.', 403);
  }
  if (cat.userId !== userId) {
    throw buildError('Categoria não pertence ao usuário.', 403);
  }

  if (payload.name !== undefined) {
    if (!String(payload.name).trim()) throw buildError('Nome da categoria é obrigatório.', 400);
    cat.name = String(payload.name).trim();
  }
  if (payload.color !== undefined) cat.color = payload.color;
  if (payload.icon !== undefined) cat.icon = payload.icon;
  if (payload.status !== undefined) cat.status = payload.status;

  await cat.save();
  return cat;
}

async function deleteCategory(userId, categoryId) {
  const cat = await Category.findByPk(categoryId);
  if (!cat) throw buildError('Categoria não encontrada.', 404);
  if (cat.isDefault) {
    throw buildError('Categorias padrão não podem ser excluídas.', 403);
  }
  if (cat.userId !== userId) {
    throw buildError('Categoria não pertence ao usuário.', 403);
  }

  const txCount = await Transaction.count({
    where: { userId, categoryId: cat.id },
  });

  if (txCount > 0) {
    cat.status = 'inactive';
    await cat.save();
    return {
      deleted: false,
      deactivated: true,
      id: cat.id,
      message: 'Categoria possui lançamentos vinculados e foi desativada para preservar o histórico.',
    };
  }

  await cat.destroy();
  return { deleted: true, id: cat.id };
}

module.exports = {
  listAccounts,
  getAccountById,
  getAccountBalance,
  createAccount,
  updateAccount,
  deleteAccount,
  listCreditCards,
  createCreditCard,
  updateCreditCard,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
