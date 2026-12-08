const fs = require('fs');
const path = require('path');
const sequelize = require('../config/database');

const models = {};
const basename = path.basename(__filename);

fs.readdirSync(__dirname)
  .filter((file) => file.indexOf('.') !== 0 && file !== basename && file.endsWith('.js'))
  .forEach((file) => {
    const model = require(path.join(__dirname, file));
    if (model && model.name) {
      models[model.name] = model;
    }
  });

Object.keys(models).forEach((modelName) => {
  if (typeof models[modelName].associate === 'function') {
    models[modelName].associate(models);
  }
});

models.sequelize = sequelize;
models.Sequelize = sequelize.constructor;

module.exports = models;