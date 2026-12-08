const { body, validationResult } = require('express-validator');

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: errors.array()[0].msg,
      details: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  return next();
}

const registerValidation = [
  body('name').trim().notEmpty().withMessage('Nome completo é obrigatório.').isLength({ max: 150 }).withMessage('Nome muito longo.'),
  body('email').trim().isEmail().withMessage('E-mail inválido.').normalizeEmail(),
  body('password').isString().isLength({ min: 8, max: 255 }).withMessage('A senha deve possuir no mínimo 8 caracteres.'),
  body('phone').optional({ nullable: true }).isString().isLength({ max: 30 }).withMessage('Telefone inválido.'),
  body('birthDate').optional({ nullable: true }).isISO8601().withMessage('Data de nascimento inválida (YYYY-MM-DD).'),
  handleValidationErrors,
];

const loginValidation = [
  body('email').trim().isEmail().withMessage('E-mail inválido.').normalizeEmail(),
  body('password').isString().notEmpty().withMessage('Senha é obrigatória.'),
  handleValidationErrors,
];

const forgotPasswordValidation = [
  body('email').trim().isEmail().withMessage('E-mail inválido.').normalizeEmail(),
  handleValidationErrors,
];

const resetPasswordValidation = [
  body('token').isString().trim().notEmpty().withMessage('Token de recuperação é obrigatório.'),
  body('newPassword').isString().isLength({ min: 8, max: 255 }).withMessage('A nova senha deve possuir no mínimo 8 caracteres.'),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
};
