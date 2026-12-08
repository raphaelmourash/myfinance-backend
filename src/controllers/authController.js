const authService = require('../services/authService');

function handleError(res, err) {
  const status = err.statusCode || 500;
  return res.status(status).json({ error: err.message || 'Erro interno do servidor.' });
}

async function register(req, res) {
  try {
    const data = await authService.register(req.body);
    return res.status(201).json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function login(req, res) {
  try {
    const data = await authService.login(req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function me(req, res) {
  try {
    const data = await authService.getMe(req.userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function updateMe(req, res) {
  try {
    const data = await authService.updateProfile(req.userId, req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function updatePassword(req, res) {
  try {
    const data = await authService.changePassword(req.userId, req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function forgotPassword(req, res) {
  try {
    const data = await authService.forgotPassword(req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function resetPassword(req, res) {
  try {
    const data = await authService.resetPassword(req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function deleteAccount(req, res) {
  try {
    const data = await authService.deleteAccount(req.userId, req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  register,
  login,
  me,
  updateMe,
  updatePassword,
  forgotPassword,
  resetPassword,
  deleteAccount,
};
