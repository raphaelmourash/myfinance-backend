const jwt = require('jsonwebtoken');
const { User } = require('../models');

function resolveUserIdFromHeaderOrQueryOrBody(req) {
  const raw = req.headers['x-user-id'] || req.body?.userId || req.query?.userId;
  const userId = Number(raw);
  if (!Number.isInteger(userId) || userId <= 0) {
    return null;
  }
  return userId;
}

function getJwtSecret() {
  return process.env.JWT_SECRET || 'myfinance-dev-secret-change-in-production';
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (!token) {
        return res.status(401).json({ error: 'Token JWT não informado.' });
      }

      const payload = jwt.verify(token, getJwtSecret());
      const user = await User.findByPk(payload.sub, {
        attributes: ['id', 'name', 'email', 'role', 'status'],
      });

      if (!user) {
        return res.status(401).json({ error: 'Usuário do token não encontrado.' });
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: 'Usuário inativo ou bloqueado.' });
      }

      req.authUser = user;
      req.userId = user.id;
      return next();
    }

    if (process.env.NODE_ENV !== 'production') {
      const fallbackUserId = resolveUserIdFromHeaderOrQueryOrBody(req);
      if (fallbackUserId) {
        req.userId = fallbackUserId;
        return next();
      }
    }

    return res.status(401).json({
      error: 'Autenticação obrigatória. Envie Authorization: Bearer <token>.',
    });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token JWT inválido ou expirado.' });
    }
    return next(err);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Autenticação JWT necessária para esta operação.' });
    }
    if (!roles.includes(req.authUser.role)) {
      return res.status(403).json({ error: 'Acesso negado para o perfil do usuário.' });
    }
    return next();
  };
}

module.exports = {
  authenticate,
  requireRole,
  getJwtSecret,
};
