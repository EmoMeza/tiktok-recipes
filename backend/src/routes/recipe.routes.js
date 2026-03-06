const express = require('express');
const router = express.Router();
const recipeController = require('../controllers/recipe.controller');

// POST /api/recipes       → submit tiktok url
// GET  /api/recipes       → list all recipes
// GET  /api/recipes/:id   → get recipe by id

router.post('/', recipeController.createRecipe);
router.get('/', recipeController.getAllRecipes);
router.get('/:id', recipeController.getRecipeById);

module.exports = router;
