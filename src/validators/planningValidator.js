const { body } = require('express-validator');
const { handleValidationErrors } = require('./authValidator');

const budgetUpsertValidation = [
  body('categoryId').isInt({ min: 1 }).withMessage('categoryId deve ser um inteiro positivo.'),
  body('month').isInt({ min: 1, max: 12 }).withMessage('month deve estar entre 1 e 12.'),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('year deve estar entre 2000 e 2100.'),
  body('amountLimit').isFloat({ gt: 0 }).withMessage('amountLimit deve ser maior que zero.'),
  handleValidationErrors,
];

const recurringCreateValidation = [
  body('categoryId').isInt({ min: 1 }).withMessage('categoryId deve ser um inteiro positivo.'),
  body('type').isIn(['income', 'expense']).withMessage('type deve ser income ou expense.'),
  body('amount').isFloat({ gt: 0 }).withMessage('amount deve ser maior que zero.'),
  body('description').trim().notEmpty().withMessage('description é obrigatória.').isLength({ max: 180 }).withMessage('description muito longa.'),
  body('frequency').optional().isIn(['weekly', 'monthly', 'yearly']).withMessage('frequency inválida.'),
  body('nextRunDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('nextRunDate deve seguir o formato YYYY-MM-DD.'),
  body('endDate').optional({ nullable: true }).matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('endDate deve seguir o formato YYYY-MM-DD.'),
  handleValidationErrors,
];

module.exports = {
  budgetUpsertValidation,
  recurringCreateValidation,
};
