require('dotenv').config();
const app = require('./app');
const { sequelize } = require('./models');

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log('Conexão com PostgreSQL (Neon) estabelecida com sucesso.');

    await sequelize.sync();
    console.log('Modelos sincronizados com sucesso.');

    app.listen(PORT, () => {
      console.log(`Servidor MyFinance rodando em http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Falha ao iniciar servidor ou conectar ao banco:', err.message);
    process.exit(1);
  }
}

startServer();
