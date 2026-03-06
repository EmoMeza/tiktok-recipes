const { Queue } = require('bullmq');
const connection = require('../config/redis');

const recipeQueue = new Queue('recipes', { connection });

module.exports = recipeQueue;
