const { Op } = require('sequelize');

function readChoices(raw) {
  const values = Array.isArray(raw) ? raw : [raw ?? ''];
  if (values.length > 100 || values.some(value => typeof value !== 'string' || value.length > 120)) {
    throw { statusCode: 400, message: 'Filtro no valido' };
  }
  return [...new Set(values.map(value => value.trim()).filter(Boolean))];
}

function choiceCondition(values) {
  if (!values.length) return undefined;
  return values.length === 1 ? values[0] : { [Op.in]: values };
}

function whereChoices(query, ...fields) {
  const where = {};
  for (const field of fields) {
    const condition = choiceCondition(readChoices(query[field]));
    if (condition !== undefined) where[field] = condition;
  }
  return where;
}

module.exports = { readChoices, choiceCondition, whereChoices };
