const { Op } = require('sequelize');
const { Account, CreditCard, Category, Transaction } = require('../models');

function toSignedCents(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents) {
  return (cents / 100).toFixed(2);
}

function isDuplicateCardPaymentExpense(tx) {
  return tx.type === 'expense' && tx.status === 'paid' && Boolean(tx.creditCardId);
}

async function getSummary(userId, filters = {}) {
  const { startDate, endDate } = filters;

  const where = { userId };
  if (startDate || endDate) {
    where.transactionDate = {};
    if (startDate) where.transactionDate[Op.gte] = startDate;
    if (endDate) where.transactionDate[Op.lte] = endDate;
  }

  const [transactions, accounts, creditCards] = await Promise.all([
    Transaction.findAll({
      where,
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name', 'type', 'icon', 'color'],
          required: false,
        },
      ],
    }),
    Account.findAll({ where: { userId } }),
    CreditCard.findAll({ where: { userId } }),
  ]);

  let paidIncomeCents = 0;
  let paidExpenseCents = 0;
  let paidTransferCents = 0;
  let pendingIncomeCents = 0;
  let pendingExpenseCents = 0;

  const expenseByCategoryMap = new Map();
  const incomeByCategoryMap = new Map();

  for (const tx of transactions) {
    if (tx.status === 'cancelled') continue;

    const cents = Math.abs(toSignedCents(tx.amount));

    if (tx.status === 'paid') {
      if (tx.type === 'income') {
        paidIncomeCents += cents;
        const catId = tx.categoryId ?? 0;
        const current = incomeByCategoryMap.get(catId) || {
          categoryId: tx.categoryId,
          name: tx.category?.name || 'Sem categoria',
          icon: tx.category?.icon || null,
          color: tx.category?.color || null,
          totalCents: 0,
        };
        current.totalCents += cents;
        incomeByCategoryMap.set(catId, current);
      } else if (tx.type === 'expense') {
        if (!isDuplicateCardPaymentExpense(tx)) {
          paidExpenseCents += cents;
          const catId = tx.categoryId ?? 0;
          const current = expenseByCategoryMap.get(catId) || {
            categoryId: tx.categoryId,
            name: tx.category?.name || 'Sem categoria',
            icon: tx.category?.icon || null,
            color: tx.category?.color || null,
            totalCents: 0,
          };
          current.totalCents += cents;
          expenseByCategoryMap.set(catId, current);
        }
      } else if (tx.type === 'transfer') {
        paidTransferCents += cents;
      }
    } else if (tx.status === 'pending') {
      if (tx.type === 'income') pendingIncomeCents += cents;
      if (tx.type === 'expense') pendingExpenseCents += cents;
    }
  }

  let totalAccountsBalanceCents = 0;
  for (const acc of accounts) {
    totalAccountsBalanceCents += toSignedCents(acc.currentBalance);
  }

  let totalCreditLimitCents = 0;
  let totalAvailableLimitCents = 0;
  for (const card of creditCards) {
    totalCreditLimitCents += toSignedCents(card.creditLimit);
    totalAvailableLimitCents += toSignedCents(card.availableLimit);
  }

  const netCashFlowCents = paidIncomeCents - paidExpenseCents;

  const mapAndSortCategories = (map) =>
    Array.from(map.values())
      .sort((a, b) => b.totalCents - a.totalCents)
      .map((item) => ({
        categoryId: item.categoryId,
        name: item.name,
        icon: item.icon,
        color: item.color,
        total: fromCents(item.totalCents),
      }));

  return {
    period: {
      startDate: startDate || null,
      endDate: endDate || null,
    },
    totals: {
      paidIncome: fromCents(paidIncomeCents),
      paidExpense: fromCents(paidExpenseCents),
      paidTransfer: fromCents(paidTransferCents),
      netCashFlow: fromCents(netCashFlowCents),
      pendingIncome: fromCents(pendingIncomeCents),
      pendingExpense: fromCents(pendingExpenseCents),
    },
    positions: {
      accountsBalance: fromCents(totalAccountsBalanceCents),
      creditCardLimit: fromCents(totalCreditLimitCents),
      creditCardAvailableLimit: fromCents(totalAvailableLimitCents),
    },
    byCategory: {
      expenses: mapAndSortCategories(expenseByCategoryMap),
      incomes: mapAndSortCategories(incomeByCategoryMap),
    },
  };
}

module.exports = {
  getSummary,
};