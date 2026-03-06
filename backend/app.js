const express = require('express');
const cors = require('cors');
const recipeRoutes = require('./src/routes/recipe.routes');
const errorHandler = require('./src/middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/recipes', recipeRoutes);

app.use(errorHandler);

module.exports = app;
