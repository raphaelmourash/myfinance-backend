const { Op } = require('sequelize');
const { sequelize, CreditCard, Account, Category, Transaction } = require('../models');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function toCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw buildError('Valor inválido.', 400);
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

async function resolveExpenseCategory(userId, categoryId, t) {
  if (categoryId !== undefined && categoryId !== null) {
    const cat = await Category.findByPk(Number(categoryId), { transaction: t });
    if (!cat) throw buildError('Categoria não encontrada.', 404);
    if (!cat.isDefault && cat.userId !== userId) {
      throw buildError('Categoria não pertence ao usuário.', 403);
    }
    if (cat.status && cat.status !== 'active') {
      throw buildError('Categoria desativada não pode ser utilizada.', 400);
    }
    if (cat.type && cat.type !== 'expense') {
      throw buildError('A categoria de pagamento de fatura deve ser do tipo expense.', 400);
    }
    return cat.id;
  }

  const fallbackCat = await Category.findOne({
    where: {
      type: 'expense',
      [Op.or]: [{ isDefault: true }, { userId }],
    },
    order: [['id', 'ASC']],
    transaction: t,
  });

  if (!fallbackCat) {
    throw buildError('Nenhuma categoria de despesa disponível para registrar o pagamento.', 400);
  }
  return fallbackCat.id;
}

async function getCardInvoicesSummary(userId, cardId, query = {}) {
  const card = await CreditCard.findOne({ where: { id: cardId, userId } });
  if (!card) throw buildError('Cartão de crédito não encontrado.', 404);

  const where = {
    userId,
    creditCardId: card.id,
    status: { [Op.ne]: 'cancelled' },
  };
  if (query.startDate || query.endDate) {
    where.transactionDate = {};
    if (query.startDate) where.transactionDate[Op.gte] = query.startDate;
    if (query.endDate) where.transactionDate[Op.lte] = query.endDate;
  }

  const transactions = await Transaction.findAll({
    where,
    include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'color', 'icon'] }],
    order: [
      ['transactionDate', 'DESC'],
      ['id', 'DESC'],
    ],
  });

  let openCents = 0;
  let paidCents = 0;
  for (const tx of transactions) {
    const c = Math.abs(toSignedCents(tx.amount));
    if (tx.status === 'paid') paidCents += c;
    else openCents += c;
  }

  const limitCents = toSignedCents(card.creditLimit);
  const availCents = toSignedCents(card.availableLimit);

  return {
    card: {
      id: card.id,
      name: card.name,
      closingDay: card.closingDay,
      dueDay: card.dueDay,
      creditLimit: fromCents(limitCents),
      availableLimit: fromCents(availCents),
      usedLimit: fromCents(Math.max(0, limitCents - availCents)),
    },
    invoice: {
      openAmount: fromCents(openCents),
      paidAmount: fromCents(paidCents),
      totalAmount: fromCents(openCents + paidCents),
      transactionCount: transactions.length,
    },
    transactions,
  };
}

async function payCardInvoice(userId, cardId, payload = {}) {
  const { accountId, categoryId, amount, paymentDate } = payload;
  if (!accountId) {
    throw buildError('accountId é obrigatório para pagamento da fatura.', 400);
  }

  const now = new Date();
  const txDate =
    paymentDate ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  return sequelize.transaction(async (t) => {
    const card = await CreditCard.findOne({
      where: { id: cardId, userId },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!card) throw buildError('Cartão de crédito não encontrado.', 404);

    const account = await Account.findOne({
      where: { id: accountId, userId },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!account) throw buildError('Conta de pagamento não encontrada.', 404);

    const pendingItems = await Transaction.findAll({
      where: {
        userId,
        creditCardId: card.id,
        status: 'pending',
      },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    let pendingTotalCents = 0;
    for (const item of pendingItems) {
      pendingTotalCents += Math.abs(toSignedCents(item.amount));
    }

    const payCents = amount !== undefined ? toCents(amount) : pendingTotalCents;
    if (payCents <= 0) {
      throw buildError('Não há valor pendente de fatura para pagar.', 400);
    }

    const resolvedCategoryId = await resolveExpenseCategory(userId, categoryId, t);

    const accCents = toSignedCents(account.currentBalance);
    account.currentBalance = fromCents(accCents - payCents);
    await account.save({ transaction: t });

    const availCents = toSignedCents(card.availableLimit);
    card.availableLimit = fromCents(availCents + payCents);
    await card.save({ transaction: t });

    for (const item of pendingItems) {
      item.status = 'paid';
      await item.save({ transaction: t });
    }

    const paymentTx = await Transaction.create(
      {
        userId,
        categoryId: resolvedCategoryId,
        accountId: account.id,
        creditCardId: null,
        type: 'expense',
        amount: fromCents(payCents),
        description: `Pagamento Fatura - ${card.name}`,
        transactionDate: txDate,
        status: 'paid',
      },
      { transaction: t }
    );

    return {
      paymentTransaction: paymentTx,
      card,
      account,
      settledItemsCount: pendingItems.length,
    };
  });
}

module.exports = {
  getCardInvoicesSummary,
  payCardInvoice,
};