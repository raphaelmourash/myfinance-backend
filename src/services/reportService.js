const { Op } = require('sequelize');
const { Account, Category, Transaction } = require('../models');

function toSignedCents(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents) {
  return (cents / 100).toFixed(2);
}

function getTodayDateStr() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeStatus(tx, todayStr) {
  if (tx.status === 'pending' && tx.transactionDate && tx.transactionDate < todayStr) {
    return 'overdue';
  }
  return tx.status;
}

function isDuplicateCardPaymentExpense(tx) {
  return tx.type === 'expense' && tx.status === 'paid' && Boolean(tx.creditCardId);
}

async function fetchFilteredTransactions(userId, filters = {}, forcedType = null) {
  const { startDate, endDate, categoryId, accountId, status, type } = filters;
  const effectiveType = forcedType || type;
  const where = { userId };

  if (effectiveType) {
    if (!['income', 'expense', 'transfer'].includes(effectiveType)) {
      const err = new Error('Filtro type inválido. Use: income, expense ou transfer.');
      err.statusCode = 400;
      throw err;
    }
    where.type = effectiveType;
  }

  if (categoryId) {
    where.categoryId = Number(categoryId);
  }

  if (accountId) {
    const accId = Number(accountId);
    where[Op.or] = [{ accountId: accId }, { destinationAccountId: accId }];
  }

  const todayStr = getTodayDateStr();

  if (status) {
    if (!['pending', 'paid', 'cancelled', 'overdue'].includes(status)) {
      const err = new Error('Filtro status inválido. Use: pending, paid, cancelled ou overdue.');
      err.statusCode = 400;
      throw err;
    }
    if (status === 'overdue') {
      where.status = 'pending';
      where.transactionDate = { ...(where.transactionDate || {}), [Op.lt]: todayStr };
    } else {
      where.status = status;
    }
  }

  if (startDate || endDate) {
    where.transactionDate = { ...(where.transactionDate || {}) };
    if (startDate) where.transactionDate[Op.gte] = startDate;
    if (endDate) where.transactionDate[Op.lte] = endDate;
  }

  const rows = await Transaction.findAll({
    where,
    include: [
      { model: Category, as: 'category', attributes: ['id', 'name', 'type', 'color', 'icon'], required: false },
      { model: Account, as: 'account', attributes: ['id', 'name', 'type'], required: false },
      { model: Account, as: 'destinationAccount', attributes: ['id', 'name', 'type'], required: false },
    ],
    order: [
      ['transactionDate', 'DESC'],
      ['id', 'DESC'],
    ],
  });

  return rows.map((row) => {
    const plain = row.toJSON();
    return {
      ...plain,
      status: normalizeStatus(plain, todayStr),
    };
  });
}

function summarizeByType(items) {
  let realizedCents = 0;
  let pendingCents = 0;
  let overdueCents = 0;
  const categoryMap = new Map();

  for (const item of items) {
    if (item.status === 'cancelled') continue;
    if (isDuplicateCardPaymentExpense(item)) continue;

    const cents = Math.abs(toSignedCents(item.amount));

    if (item.status === 'paid') realizedCents += cents;
    else if (item.status === 'overdue') overdueCents += cents;
    else if (item.status === 'pending') pendingCents += cents;

    const catId = item.categoryId ?? 0;
    const current = categoryMap.get(catId) || {
      categoryId: item.categoryId,
      name: item.category?.name || 'Sem categoria',
      realizedCents: 0,
      forecastCents: 0,
    };

    if (item.status === 'paid') {
      current.realizedCents += cents;
    } else if (item.status === 'pending' || item.status === 'overdue') {
      current.forecastCents += cents;
    }
    categoryMap.set(catId, current);
  }

  const byCategory = Array.from(categoryMap.values())
    .sort((a, b) => b.realizedCents + b.forecastCents - (a.realizedCents + a.forecastCents))
    .map((entry) => ({
      categoryId: entry.categoryId,
      name: entry.name,
      realized: fromCents(entry.realizedCents),
      forecast: fromCents(entry.forecastCents),
      total: fromCents(entry.realizedCents + entry.forecastCents),
    }));

  return {
    realized: fromCents(realizedCents),
    pending: fromCents(pendingCents),
    overdue: fromCents(overdueCents),
    projectedTotal: fromCents(realizedCents + pendingCents + overdueCents),
    byCategory,
    items,
  };
}

async function getIncomeReport(userId, filters = {}) {
  const items = await fetchFilteredTransactions(userId, filters, 'income');
  return {
    reportType: 'income',
    filters: {
      startDate: filters.startDate || null,
      endDate: filters.endDate || null,
      categoryId: filters.categoryId ? Number(filters.categoryId) : null,
      accountId: filters.accountId ? Number(filters.accountId) : null,
      status: filters.status || null,
    },
    ...summarizeByType(items),
  };
}

async function getExpenseReport(userId, filters = {}) {
  const items = await fetchFilteredTransactions(userId, filters, 'expense');
  return {
    reportType: 'expenses',
    filters: {
      startDate: filters.startDate || null,
      endDate: filters.endDate || null,
      categoryId: filters.categoryId ? Number(filters.categoryId) : null,
      accountId: filters.accountId ? Number(filters.accountId) : null,
      status: filters.status || null,
    },
    ...summarizeByType(items),
  };
}

async function getCashFlowReport(userId, filters = {}) {
  const [accounts, items] = await Promise.all([
    Account.findAll({ where: { userId } }),
    fetchFilteredTransactions(userId, filters, null),
  ]);

  let currentAccountsCents = 0;
  for (const acc of accounts) {
    currentAccountsCents += toSignedCents(acc.currentBalance);
  }

  let inflowRealizedCents = 0;
  let outflowRealizedCents = 0;
  let inflowPendingCents = 0;
  let outflowPendingCents = 0;

  for (const tx of items) {
    if (tx.status === 'cancelled' || tx.type === 'transfer') continue;
    if (isDuplicateCardPaymentExpense(tx)) continue;

    const cents = Math.abs(toSignedCents(tx.amount));
    if (tx.status === 'paid') {
      if (tx.type === 'income') inflowRealizedCents += cents;
      if (tx.type === 'expense') outflowRealizedCents += cents;
    } else if (tx.status === 'pending' || tx.status === 'overdue') {
      if (tx.type === 'income') inflowPendingCents += cents;
      if (tx.type === 'expense') outflowPendingCents += cents;
    }
  }

  const netRealizedCents = inflowRealizedCents - outflowRealizedCents;
  const netProjectedCents = netRealizedCents + (inflowPendingCents - outflowPendingCents);

  return {
    reportType: 'cash-flow',
    filters: {
      startDate: filters.startDate || null,
      endDate: filters.endDate || null,
      categoryId: filters.categoryId ? Number(filters.categoryId) : null,
      accountId: filters.accountId ? Number(filters.accountId) : null,
      status: filters.status || null,
    },
    realized: {
      inflows: fromCents(inflowRealizedCents),
      outflows: fromCents(outflowRealizedCents),
      net: fromCents(netRealizedCents),
    },
    forecast: {
      inflows: fromCents(inflowPendingCents),
      outflows: fromCents(outflowPendingCents),
      netProjected: fromCents(netProjectedCents),
    },
    currentAccountsBalance: fromCents(currentAccountsCents),
    items,
  };
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function exportTransactionsCsv(userId, filters = {}) {
  const items = await fetchFilteredTransactions(userId, filters, null);
  const header = ['id', 'transactionDate', 'type', 'status', 'category', 'account', 'description', 'amount'];
  const lines = [header.join(';')];

  for (const tx of items) {
    lines.push(
      [
        tx.id,
        tx.transactionDate,
        tx.type,
        tx.status,
        tx.category?.name || '',
        tx.account?.name || '',
        tx.description,
        tx.amount,
      ]
        .map(escapeCsvCell)
        .join(';')
    );
  }

  return lines.join('\r\n');
}

module.exports = {
  getIncomeReport,
  getExpenseReport,
  getCashFlowReport,
  exportTransactionsCsv,
};