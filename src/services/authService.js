const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { getJwtSecret } = require('../middlewares/authMiddleware');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function signToken(user) {
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn }
  );
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    birthDate: user.birthDate,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function register({ name, email, password, phone = null, birthDate = null }) {
  if (!name || !String(name).trim()) {
    throw buildError('Nome completo é obrigatório.', 400);
  }
  if (!email || !String(email).trim()) {
    throw buildError('E-mail é obrigatório.', 400);
  }
  if (!password || String(password).length < 8) {
    throw buildError('A senha deve possuir no mínimo 8 caracteres.', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ where: { email: normalizedEmail } });
  if (existing) {
    throw buildError('Já existe um usuário cadastrado com este e-mail.', 409);
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password),
    phone,
    birthDate,
    role: 'user',
    status: 'active',
  });

  const token = signToken(user);
  return {
    token,
    user: sanitizeUser(user),
  };
}

async function login({ email, password }) {
  if (!email || !password) {
    throw buildError('E-mail e senha são obrigatórios.', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ where: { email: normalizedEmail } });
  if (!user) {
    throw buildError('Credenciais inválidas.', 401);
  }

  const isValid = await user.checkPassword(String(password));
  if (!isValid) {
    throw buildError('Credenciais inválidas.', 401);
  }

  if (user.status !== 'active') {
    throw buildError('Usuário desativado não pode realizar login.', 403);
  }

  const token = signToken(user);
  return {
    token,
    user: sanitizeUser(user),
  };
}

async function getMe(userId) {
  const user = await User.findByPk(userId);
  if (!user) {
    throw buildError('Usuário não encontrado.', 404);
  }
  return sanitizeUser(user);
}

async function updateProfile(userId, payload = {}) {
  const user = await User.findByPk(userId);
  if (!user) throw buildError('Usuário não encontrado.', 404);

  if (payload.name !== undefined) {
    if (!String(payload.name).trim()) throw buildError('Nome é obrigatório.', 400);
    user.name = String(payload.name).trim();
  }
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.birthDate !== undefined) user.birthDate = payload.birthDate;

  await user.save();
  return sanitizeUser(user);
}

async function changePassword(userId, { currentPassword, newPassword }) {
  if (!currentPassword || !newPassword) {
    throw buildError('Senha atual e nova senha são obrigatórias.', 400);
  }
  if (String(newPassword).length < 8) {
    throw buildError('A nova senha deve possuir no mínimo 8 caracteres.', 400);
  }

  const user = await User.findByPk(userId);
  if (!user) throw buildError('Usuário não encontrado.', 404);

  const valid = await user.checkPassword(String(currentPassword));
  if (!valid) {
    throw buildError('Senha atual incorreta.', 401);
  }

  user.password = String(newPassword);
  await user.save();
  return { updated: true, message: 'Senha atualizada com sucesso.' };
}

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
};
