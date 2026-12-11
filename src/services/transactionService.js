const { Op } = require('sequelize');
const { sequelize, Account, CreditCard, Category, Transaction } = require('../models');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function toCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw buildError('Valor monetário deve ser maior que zero.', 400);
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

function assertOwned(record, userId, label) {
  if (!record) {
    throw buildError(`${label} não encontrado.`, 404);
  }
  if (record.userId !== userId) {
    throw buildError(`${label} não pertence ao usuário.`, 403);
  }
}

function assertValidCategory(category, userId, txType) {
  if (!category) {
    throw buildError('Categoria não encontrada.', 404);
  }
  if (!category.isDefault && category.userId !== userId) {
    throw buildError('Categoria não pertence ao usuário.', 403);
  }
  if (category.status && category.status !== 'active') {
    throw buildError('Categoria desativada não pode ser utilizada em lançamentos.', 400);
  }
  if ((txType === 'income' || txType === 'expense') && category.type && category.type !== txType) {
    throw buildError(`Categoria incompatível com o tipo de lançamento (${txType}).`, 400);
  }
}

function splitInstallmentsCents(totalCents, totalInstallments) {
  const base = Math.floor(totalCents / totalInstallments);
  const remainder = totalCents % totalInstallments;
  const list = [];
  for (let i = 1; i <= totalInstallments; i += 1) {
    list.push(base + (i <= remainder ? 1 : 0));
  }
  return list;
}

function addMonthsToDateStr(dateStr, monthsToAdd) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (!match) {
    throw buildError('transactionDate inválida. Use o formato YYYY-MM-DD.', 400);
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1 + monthsToAdd;
  const day = Number(match[3]);

  const targetYear = year + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  const mm = String(targetMonth + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

async function applyBalanceDelta(account, deltaCents, t) {
  const nextCents = toSignedCents(account.currentBalance) + deltaCents;
  account.currentBalance = fromCents(nextCents);
  await account.save({ transaction: t });
}

async function applyCardLimitDelta(card, deltaCents, t) {
  const nextCents = toSignedCents(card.availableLimit) + deltaCents;
  card.availableLimit = fromCents(nextCents);
  await card.save({ transaction: t });
}

async function applyPaidImpact(tx, direction, t) {
  const amountCents = toCents(tx.amount) * direction;

  if (tx.type === 'income' && tx.accountId) {
    const acc = await Account.findByPk(tx.accountId, { transaction: t, lock: t.LOCK.UPDATE });
    if (acc) await applyBalanceDelta(acc, amountCents, t);
  } else if (tx.type === 'expense') {
    if (tx.accountId) {
      const acc = await Account.findByPk(tx.accountId, { transaction: t, lock: t.LOCK.UPDATE });
      if (acc) await applyBalanceDelta(acc, -amountCents, t);
    }
    if (tx.creditCardId && direction === -1) {
      const card = await CreditCard.findByPk(tx.creditCardId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (card) await applyCardLimitDelta(card, Math.abs(amountCents), t);
    }
  } else if (tx.type === 'transfer') {
    if (tx.accountId) {
      const src = await Account.findByPk(tx.accountId, { transaction: t, lock: t.LOCK.UPDATE });
      if (src) await applyBalanceDelta(src, -amountCents, t);
    }
    if (tx.destinationAccountId) {
      const dst = await Account.findByPk(tx.destinationAccountId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (dst) await applyBalanceDelta(dst, amountCents, t);
    }
  }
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
    throw buildError(
      'Campos obrigatórios ausentes: userId, categoryId, type, description, transactionDate.',
      400
    );
  }

  if (!['income', 'expense', 'transfer'].includes(type)) {
    throw buildError('Tipo de lançamento inválido. Use: income, expense ou transfer.', 400);
  }

  if (!['pending', 'paid', 'cancelled'].includes(status)) {
    throw buildError('Status inválido. Use: pending, paid ou cancelled.', 400);
  }

  const installmentsCount =
    totalInstallments !== null && totalInstallments !== undefined
      ? Number(totalInstallments)
      : 1;

  if (!Number.isInteger(installmentsCount) || installmentsCount < 1 || installmentsCount > 120) {
    throw buildError('totalInstallments deve ser um inteiro entre 1 e 120.', 400);
  }

  const amountCents = toCents(amount);

  return sequelize.transaction(async (t) => {
    const category = await Category.findByPk(categoryId, { transaction: t });
    assertValidCategory(category, userId, type);

    let sourceAccount = null;
    let destAccount = null;
    let creditCard = null;

    if (accountId) {
      sourceAccount = await Account.findByPk(accountId, { transaction: t, lock: t.LOCK.UPDATE });
      assertOwned(sourceAccount, userId, 'Conta de origem');
    }

    if (destinationAccountId) {
      destAccount = await Account.findByPk(destinationAccountId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      assertOwned(destAccount, userId, 'Conta de destino');
    }

    if (creditCardId) {
      creditCard = await CreditCard.findByPk(creditCardId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      assertOwned(creditCard, userId, 'Cartão de crédito');
    }

    if (type === 'transfer') {
      if (!sourceAccount || !destAccount) {
        throw buildError(
          'Transferência exige conta de origem (accountId) e conta de destino (destinationAccountId).',
          400
        );
      }
      if (sourceAccount.id === destAccount.id) {
        throw buildError('Conta de origem e conta de destino devem ser diferentes.', 400);
      }
      if (installmentsCount > 1) {
        throw buildError('Transferência não suporta parcelamento múltiplo.', 400);
      }
    } else if (!sourceAccount && !creditCard) {
      throw buildError(
        'Lançamento exige uma conta (accountId) ou um cartão de crédito (creditCardId).',
        400
      );
    }

    const installmentCentsList = splitInstallmentsCents(amountCents, installmentsCount);
    const trimmedDesc = description.trim();
    const createdRecords = [];

    for (let idx = 0; idx < installmentsCount; idx += 1) {
      const currentInstallment = installmentsCount > 1 ? idx + 1 : installmentNumber;
      const totalInstValue = installmentsCount > 1 ? installmentsCount : totalInstallments;
      const itemCents = installmentCentsList[idx];
      const itemDate =
        installmentsCount > 1 ? addMonthsToDateStr(transactionDate, idx) : transactionDate;
      const itemDesc =
        installmentsCount > 1
          ? `${trimmedDesc} (${idx + 1}/${installmentsCount})`
          : trimmedDesc;

      if (status !== 'cancelled') {
        if (type === 'income' && sourceAccount && status === 'paid') {
          await applyBalanceDelta(sourceAccount, itemCents, t);
        } else if (type === 'expense') {
          if (sourceAccount && status === 'paid') {
            await applyBalanceDelta(sourceAccount, -itemCents, t);
          }
          if (creditCard) {
            await applyCardLimitDelta(creditCard, -itemCents, t);
          }
        } else if (type === 'transfer' && status === 'paid') {
          await applyBalanceDelta(sourceAccount, -itemCents, t);
          await applyBalanceDelta(destAccount, itemCents, t);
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
          amount: fromCents(itemCents),
          description: itemDesc,
          transactionDate: itemDate,
          status,
          installmentNumber: currentInstallment,
          totalInstallments: totalInstValue,
          isRecurring,
          notes,
        },
        { transaction: t }
      );

      createdRecords.push(created);
    }

    return installmentsCount > 1 ? createdRecords : createdRecords[0];
  });
}

async function updateTransaction(transactionId, userId, updates = {}) {
  const { description, categoryId, transactionDate, status, notes } = updates;

  return sequelize.transaction(async (t) => {
    const tx = await Transaction.findByPk(transactionId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    assertOwned(tx, userId, 'Lançamento');

    if (categoryId !== undefined) {
      const category = await Category.findByPk(categoryId, { transaction: t });
      assertValidCategory(category, userId, tx.type);
      tx.categoryId = Number(categoryId);
    }

    if (description !== undefined) {
      const trimmed = String(description).trim();
      if (!trimmed) {
        throw buildError('description não pode ser vazia.', 400);
      }
      tx.description = trimmed;
    }

    if (transactionDate !== undefined) {
      addMonthsToDateStr(transactionDate, 0);
      tx.transactionDate = transactionDate;
    }

    if (notes !== undefined) {
      tx.notes = notes;
    }

    if (status !== undefined && status !== tx.status) {
      if (!['pending', 'paid', 'cancelled'].includes(status)) {
        throw buildError('Status inválido. Use: pending, paid ou cancelled.', 400);
      }

      if (tx.status === 'cancelled') {
        throw buildError('Lançamento cancelado não pode ter o status alterado.', 409);
      }

      if (tx.status === 'pending' && status === 'paid') {
        await applyPaidImpact(tx, 1, t);
      } else if (tx.status === 'paid' && (status === 'pending' || status === 'cancelled')) {
        await applyPaidImpact(tx, -1, t);
      } else if (tx.status === 'pending' && status === 'cancelled' && tx.creditCardId) {
        const card = await CreditCard.findByPk(tx.creditCardId, {
          transaction: t,
          lock: t.LOCK.UPDATE,
        });
        if (card) await applyCardLimitDelta(card, toCents(tx.amount), t);
      }

      tx.status = status;
    }

    await tx.save({ transaction: t });
    return tx;
  });
}

async function payTransaction(transactionId, userId) {
  return updateTransaction(transactionId, userId, { status: 'paid' });
}

async function cancelTransaction(transactionId, userId) {
  return updateTransaction(transactionId, userId, { status: 'cancelled' });
}

async function deleteTransaction(transactionId, userId) {
  return sequelize.transaction(async (t) => {
    const tx = await Transaction.findByPk(transactionId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    assertOwned(tx, userId, 'Lançamento');

    if (tx.status !== 'cancelled' && tx.creditCardId) {
      const card = await CreditCard.findByPk(tx.creditCardId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (card) await applyCardLimitDelta(card, toCents(tx.amount), t);
    }

    if (tx.status === 'paid' && !tx.creditCardId) {
      await applyPaidImpact(tx, -1, t);
    }

    await tx.destroy({ transaction: t });
    return { deleted: true, id: transactionId };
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
  const { startDate, endDate, type, status, accountId, creditCardId, categoryId } = filters;

  const where = { userId };

  if (type) {
    if (!['income', 'expense', 'transfer'].includes(type)) {
      throw buildError('Filtro type inválido. Use: income, expense ou transfer.', 400);
    }
    where.type = type;
  }

  if (status) {
    if (!['pending', 'paid', 'cancelled'].includes(status)) {
      throw buildError('Filtro status inválido. Use: pending, paid ou cancelled.', 400);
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
  updateTransaction,
  payTransaction,
  cancelTransaction,
  deleteTransaction,
  listTransactions,
  getTransactionById,
};