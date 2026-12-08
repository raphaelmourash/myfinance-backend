const { RecurringRule, Category, Account, CreditCard } = require('../models');
const transactionService = require('./transactionService');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function advanceDate(dateStr, frequency) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (!match) throw buildError('nextRunDate inválida (YYYY-MM-DD).', 400);
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

  if (frequency === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (frequency === 'yearly') dt.setFullYear(dt.getFullYear() + 1);
  else {
    const targetMonth = dt.getMonth() + 1;
    const targetYear = dt.getFullYear();
    const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
    dt.setFullYear(targetYear, targetMonth, Math.min(dt.getDate(), lastDay));
  }

  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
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
  if (!['weekly', 'monthly', 'yearly'].includes(frequency)) {
    throw buildError('frequency inválida. Use weekly, monthly ou yearly.', 400);
  }
  advanceDate(nextRunDate, frequency);

  return RecurringRule.create({
    userId,
    categoryId: Number(categoryId),
    accountId: accountId ? Number(accountId) : null,
    creditCardId: creditCardId ? Number(creditCardId) : null,
    type,
    amount: Number(amount).toFixed(2),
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

  if (payload.categoryId !== undefined) rule.categoryId = Number(payload.categoryId);
  if (payload.accountId !== undefined) rule.accountId = payload.accountId ? Number(payload.accountId) : null;
  if (payload.creditCardId !== undefined) rule.creditCardId = payload.creditCardId ? Number(payload.creditCardId) : null;
  if (payload.description !== undefined) rule.description = String(payload.description).trim();
  if (payload.amount !== undefined) rule.amount = Number(payload.amount).toFixed(2);
  if (payload.frequency !== undefined) rule.frequency = payload.frequency;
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

  const tx = await transactionService.createTransaction({
    userId,
    categoryId: rule.categoryId,
    accountId: rule.accountId,
    creditCardId: rule.creditCardId,
    type: rule.type,
    amount: overrides.amount || rule.amount,
    description: overrides.description || rule.description,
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
