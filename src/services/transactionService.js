const { Op } = require('sequelize');
const { sequelize, Account, CreditCard, Category, Transaction } = require('../models');

function toCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('Valor monetário deve ser maior que zero.');
  }
  return Math.round(num * 100);
}

function fromCents(cents) {
  return (cents / 100).toFixed(2);
}

function assertOwned(record, userId, label) {
  if (!record) {
    const err = new Error(`${label} não encontrado.`);
    err.statusCode = 404;
    throw err;
  }
  if (record.userId !== userId) {
    const err = new Error(`${label} não pertence ao usuário.`);
    err.statusCode = 403;
    throw err;
  }
}

async function applyBalanceDelta(account, deltaCents, transaction) {
  const currentCents = toCents(Math.abs(Number(account.currentBalance))) * (Number(account.currentBalance) < 0 ? -1 : 1);
  const nextCents = currentCents + deltaCents;
  account.currentBalance = fromCents(nextCents);
  await account.save({ transaction });
}

async function applyCardLimitDelta(card, deltaCents, transaction) {
  const availCents = toCents(Math.abs(Number(card.availableLimit))) * (Number(card.availableLimit) < 0 ? -1 : 1);
  const nextCents = availCents + deltaCents;
  card.availableLimit = fromCents(nextCents);
  await card.save({ transaction });
}

async function createTransaction(payload) {
  const {
    userId,
    categoryId,
    accountId = null,
    creditCardId = null,
    destinationAccountId = null,
    type,
    amount,
    description,
    transactionDate,
    status = 'paid',
    installmentNumber = null,
    totalInstallments = null,
    isRecurring = false,
    notes = null,
  } = payload;

  if (!userId || !categoryId || !type || !description || !transactionDate) {
    const err = new Error('Campos obrigatórios ausentes: userId, categoryId, type, description, transactionDate.');
    err.statusCode = 400;
    throw err;
  }

  if (!['income', 'expense', 'transfer'].includes(type)) {
    const err = new Error('Tipo de lançamento inválido. Use: income, expense ou transfer.');
    err.statusCode = 400;
    throw err;
  }

  if (!['pending', 'paid', 'cancelled'].includes(status)) {
    const err = new Error('Status inválido. Use: pending, paid ou cancelled.');
    err.statusCode = 400;
    throw err;
  }

  const amountCents = toCents(amount);

  return sequelize.transaction(async (t) => {
    const category = await Category.findByPk(categoryId, { transaction: t });
    if (!category) {
      const err = new Error('Categoria não encontrada.');
      err.statusCode = 404;
      throw err;
    }
    if (!category.isDefault && category.userId !== userId) {
      const err = new Error('Categoria não pertence ao usuário.');
      err.statusCode = 403;
      throw err;
    }

    let sourceAccount = null;
    let destAccount = null;
    let creditCard = null;

    if (accountId) {
      sourceAccount = await Account.findByPk(accountId, { transaction: t, lock: t.LOCK.UPDATE });
      assertOwned(sourceAccount, userId, 'Conta de origem');
    }

    if (destinationAccountId) {
      destAccount = await Account.findByPk(destinationAccountId, { transaction: t, lock: t.LOCK.UPDATE });
      assertOwned(destAccount, userId, 'Conta de destino');
    }

    if (creditCardId) {
      creditCard = await CreditCard.findByPk(creditCardId, { transaction: t, lock: t.LOCK.UPDATE });
      assertOwned(creditCard, userId, 'Cartão de crédito');
    }

    if (type === 'transfer') {
      if (!sourceAccount || !destAccount) {
        const err = new Error('Transferência exige conta de origem (accountId) e conta de destino (destinationAccountId).');
        err.statusCode = 400;
        throw err;
      }
      if (sourceAccount.id === destAccount.id) {
        const err = new Error('Conta de origem e conta de destino devem ser diferentes.');
        err.statusCode = 400;
        throw err;
      }
    } else if (!sourceAccount && !creditCard) {
      const err = new Error('Lançamento exige uma conta (accountId) ou um cartão de crédito (creditCardId).');
      err.statusCode = 400;
      throw err;
    }

    if (status === 'paid') {
      if (type === 'income' && sourceAccount) {
        await applyBalanceDelta(sourceAccount, amountCents, t);
      } else if (type === 'expense') {
        if (sourceAccount) {
          await applyBalanceDelta(sourceAccount, -amountCents, t);
        }
        if (creditCard) {
          await applyCardLimitDelta(creditCard, -amountCents, t);
        }
      } else if (type === 'transfer') {
        await applyBalanceDelta(sourceAccount, -amountCents, t);
        await applyBalanceDelta(destAccount, amountCents, t);
      }
    }

    const created = await Transaction.create(
      {
        userId,
        categoryId,
        accountId: sourceAccount ? sourceAccount.id : null,
        creditCardId: creditCard ? creditCard.id : null,
        destinationAccountId: destAccount ? destAccount.id : null,
        type,
        amount: fromCents(amountCents),
        description: description.trim(),
        transactionDate,
        status,
        installmentNumber,
        totalInstallments,
        isRecurring,
        notes,
      },
      { transaction: t }
    );

    return created;
  });
}

async function cancelTransaction(transactionId, userId) {
  return sequelize.transaction(async (t) => {
    const tx = await Transaction.findByPk(transactionId, { transaction: t, lock: t.LOCK.UPDATE });
    assertOwned(tx, userId, 'Lançamento');

    if (tx.status === 'cancelled') {
      const err = new Error('Lançamento já está cancelado.');
      err.statusCode = 409;
      throw err;
    }

    const previousStatus = tx.status;
    const amountCents = toCents(tx.amount);

    if (previousStatus === 'paid') {
      if (tx.type === 'income' && tx.accountId) {
        const acc = await Account.findByPk(tx.accountId, { transaction: t, lock: t.LOCK.UPDATE });
        if (acc) await applyBalanceDelta(acc, -amountCents, t);
      } else if (tx.type === 'expense') {
        if (tx.accountId) {
          const acc = await Account.findByPk(tx.accountId, { transaction: t, lock: t.LOCK.UPDATE });
          if (acc) await applyBalanceDelta(acc, amountCents, t);
        }
        if (tx.creditCardId) {
          const card = await CreditCard.findByPk(tx.creditCardId, { transaction: t, lock: t.LOCK.UPDATE });
          if (card) await applyCardLimitDelta(card, amountCents, t);
        }
      } else if (tx.type === 'transfer') {
        if (tx.accountId) {
          const src = await Account.findByPk(tx.accountId, { transaction: t, lock: t.LOCK.UPDATE });
          if (src) await applyBalanceDelta(src, amountCents, t);
        }
        if (tx.destinationAccountId) {
          const dst = await Account.findByPk(tx.destinationAccountId, { transaction: t, lock: t.LOCK.UPDATE });
          if (dst) await applyBalanceDelta(dst, -amountCents, t);
        }
      }
    }

    tx.status = 'cancelled';
    await tx.save({ transaction: t });

    return tx;
  });
}

function buildTransactionIncludes() {
  return [
    { model: Category, as: 'category', attributes: ['id', 'name', 'type', 'icon', 'color'], required: false },
    { model: Account, as: 'account', attributes: ['id', 'name', 'type'], required: false },
    { model: Account, as: 'destinationAccount', attributes: ['id', 'name', 'type'], required: false },
    { model: CreditCard, as: 'creditCard', attributes: ['id', 'name'], required: false },
  ];
}

async function listTransactions(userId, filters = {}) {
  const {
    startDate,
    endDate,
    type,
    status,
    accountId,
    creditCardId,
    categoryId,
  } = filters;

  const where = { userId };

  if (type) {
    if (!['income', 'expense', 'transfer'].includes(type)) {
      const err = new Error('Filtro type inválido. Use: income, expense ou transfer.');
      err.statusCode = 400;
      throw err;
    }
    where.type = type;
  }

  if (status) {
    if (!['pending', 'paid', 'cancelled'].includes(status)) {
      const err = new Error('Filtro status inválido. Use: pending, paid ou cancelled.');
      err.statusCode = 400;
      throw err;
    }
    where.status = status;
  }

  if (accountId) {
    const accId = Number(accountId);
    where[Op.or] = [{ accountId: accId }, { destinationAccountId: accId }];
  }

  if (creditCardId) where.creditCardId = Number(creditCardId);
  if (categoryId) where.categoryId = Number(categoryId);

  if (startDate || endDate) {
    where.transactionDate = {};
    if (startDate) where.transactionDate[Op.gte] = startDate;
    if (endDate) where.transactionDate[Op.lte] = endDate;
  }

  return Transaction.findAll({
    where,
    include: buildTransactionIncludes(),
    order: [
      ['transactionDate', 'DESC'],
      ['id', 'DESC'],
    ],
  });
}

async function getTransactionById(transactionId, userId) {
  const tx = await Transaction.findByPk(transactionId, {
    include: buildTransactionIncludes(),
  });

  assertOwned(tx, userId, 'Lançamento');
  return tx;
}

module.exports = {
  createTransaction,
  cancelTransaction,
  listTransactions,
  getTransactionById,
};
