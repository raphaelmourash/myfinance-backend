const { Op } = require('sequelize');
const { RecurringRule, Category, Account, CreditCard, Transaction } = require('../models');
const transactionService = require('./transactionService');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const FREQUENCY_MONTHS = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

function advanceDate(dateStr, frequency) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (!match) throw buildError('nextRunDate inválida (YYYY-MM-DD).', 400);
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

  if (frequency === 'weekly') {
    dt.setDate(dt.getDate() + 7);
  } else if (FREQUENCY_MONTHS[frequency]) {
    const targetMonth = dt.getMonth() + FREQUENCY_MONTHS[frequency];
    const targetYear = dt.getFullYear();
    const normalizedYear = targetYear + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const lastDay = new Date(normalizedYear, normalizedMonth + 1, 0).getDate();
    dt.setFullYear(normalizedYear, normalizedMonth, Math.min(dt.getDate(), lastDay));
  } else {
    throw buildError('frequency inválida.', 400);
  }

  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

async function validateRuleDependencies(userId, { categoryId, accountId, creditCardId, type }) {
  const cat = await Category.findByPk(Number(categoryId));
  if (!cat) throw buildError('Categoria não encontrada.', 404);
  if (!cat.isDefault && cat.userId !== userId) {
    throw buildError('Categoria não pertence ao usuário.', 403);
  }
  if (cat.status && cat.status !== 'active') {
    throw buildError('Categoria desativada não pode ser usada em recorrência.', 400);
  }
  if (type && cat.type && cat.type !== type) {
    throw buildError(`Categoria incompatível com o tipo da recorrência (${type}).`, 400);
  }

  if (accountId) {
    const acc = await Account.findOne({ where: { id: Number(accountId), userId } });
    if (!acc) throw buildError('Conta não encontrada.', 404);
  }

  if (creditCardId) {
    const card = await CreditCard.findOne({ where: { id: Number(creditCardId), userId } });
    if (!card) throw buildError('Cartão de crédito não encontrado.', 404);
  }
}

async function listRules(userId) {
  return RecurringRule.findAll({
    where: { userId },
    include: [
      { model: Category, as: 'category', attributes: ['id', 'name', 'type'] },
      { model: Account, as: 'account', attributes: ['id', 'name'] },
      { model: CreditCard, as: 'creditCard', attributes: ['id', 'name'] },
    ],
    order: [['id', 'ASC']],
  });
}

async function createRule(userId, payload) {
  const {
    categoryId,
    accountId = null,
    creditCardId = null,
    type,
    amount,
    description,
    frequency = 'monthly',
    nextRunDate,
    endDate = null,
    active = true,
  } = payload;

  if (!categoryId || !type || !amount || !description || !nextRunDate) {
    throw buildError('categoryId, type, amount, description e nextRunDate são obrigatórios.', 400);
  }
  if (!['income', 'expense'].includes(type)) {
    throw buildError('type de recorrência deve ser income ou expense.', 400);
  }
  if (!['weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly'].includes(frequency)) {
    throw buildError(
      'frequency inválida. Use weekly, monthly, bimonthly, quarterly, semiannual ou yearly.',
      400
    );
  }
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw buildError('Valor da recorrência deve ser maior que zero.', 400);
  }

  advanceDate(nextRunDate, frequency);
  await validateRuleDependencies(userId, { categoryId, accountId, creditCardId, type });

  return RecurringRule.create({
    userId,
    categoryId: Number(categoryId),
    accountId: accountId ? Number(accountId) : null,
    creditCardId: creditCardId ? Number(creditCardId) : null,
    type,
    amount: numAmount.toFixed(2),
    description: String(description).trim(),
    frequency,
    nextRunDate,
    endDate,
    active: Boolean(active),
  });
}

async function updateRule(userId, ruleId, payload) {
  const rule = await RecurringRule.findOne({ where: { id: ruleId, userId } });
  if (!rule) throw buildError('Regra de recorrência não encontrada.', 404);

  const nextCategoryId = payload.categoryId !== undefined ? Number(payload.categoryId) : rule.categoryId;
  const nextAccountId =
    payload.accountId !== undefined
      ? payload.accountId
        ? Number(payload.accountId)
        : null
      : rule.accountId;
  const nextCreditCardId =
    payload.creditCardId !== undefined
      ? payload.creditCardId
        ? Number(payload.creditCardId)
        : null
      : rule.creditCardId;

  await validateRuleDependencies(userId, {
    categoryId: nextCategoryId,
    accountId: nextAccountId,
    creditCardId: nextCreditCardId,
    type: rule.type,
  });

  rule.categoryId = nextCategoryId;
  rule.accountId = nextAccountId;
  rule.creditCardId = nextCreditCardId;

  if (payload.description !== undefined) {
    if (!String(payload.description).trim()) throw buildError('Descrição é obrigatória.', 400);
    rule.description = String(payload.description).trim();
  }
  if (payload.amount !== undefined) {
    const numAmount = Number(payload.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw buildError('Valor da recorrência deve ser maior que zero.', 400);
    }
    rule.amount = numAmount.toFixed(2);
  }
  if (payload.frequency !== undefined) {
    if (!['weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly'].includes(payload.frequency)) {
      throw buildError('frequency inválida.', 400);
    }
    rule.frequency = payload.frequency;
  }
  if (payload.nextRunDate !== undefined) rule.nextRunDate = payload.nextRunDate;
  if (payload.endDate !== undefined) rule.endDate = payload.endDate;
  if (payload.active !== undefined) rule.active = Boolean(payload.active);

  await rule.save();
  return rule;
}

async function setRuleActive(userId, ruleId, active) {
  return updateRule(userId, ruleId, { active: Boolean(active) });
}

async function deleteRule(userId, ruleId) {
  const rule = await RecurringRule.findOne({ where: { id: ruleId, userId } });
  if (!rule) throw buildError('Regra de recorrência não encontrada.', 404);
  await rule.destroy();
  return { deleted: true, id: ruleId };
}

async function generateTransactionFromRule(userId, ruleId, overrides = {}) {
  const rule = await RecurringRule.findOne({ where: { id: ruleId, userId } });
  if (!rule) throw buildError('Regra de recorrência não encontrada.', 404);
  if (!rule.active) throw buildError('Regra de recorrência está pausada.', 400);

  const txDate = overrides.transactionDate || rule.nextRunDate;
  if (rule.endDate && txDate > rule.endDate) {
    throw buildError('A data da ocorrência ultrapassou a data final (endDate) da recorrência.', 400);
  }

  const resolvedDesc = overrides.description || rule.description;

  const existingOccurrence = await Transaction.findOne({
    where: {
      userId,
      isRecurring: true,
      type: rule.type,
      transactionDate: txDate,
      description: resolvedDesc,
      status: { [Op.ne]: 'cancelled' },
    },
  });

  if (existingOccurrence) {
    throw buildError('Já existe uma ocorrência gerada para esta recorrência nesta data.', 409);
  }

  const tx = await transactionService.createTransaction({
    userId,
    categoryId: rule.categoryId,
    accountId: rule.accountId,
    creditCardId: rule.creditCardId,
    type: rule.type,
    amount: overrides.amount || rule.amount,
    description: resolvedDesc,
    transactionDate: txDate,
    status: overrides.status || 'pending',
    isRecurring: true,
  });

  const nextDate = advanceDate(txDate, rule.frequency);
  rule.nextRunDate = nextDate;
  if (rule.endDate && nextDate > rule.endDate) {
    rule.active = false;
  }
  await rule.save();

  return {
    transaction: tx,
    rule,
  };
}

module.exports = {
  listRules,
  createRule,
  updateRule,
  setRuleActive,
  deleteRule,
  generateTransactionFromRule,
};