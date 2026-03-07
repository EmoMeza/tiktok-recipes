const Recipe = require('../models/Recipe.model');
const recipeQueue = require('../queue/recipe.queue');

exports.createRecipe = async (req, res, next) => {
    try {
        const url = req.body.url;

        if (!url) {
            return res.status(400).json({ message: 'URL is required' });
        }
        const recipe = new Recipe({ tiktokUrl: url });
        await recipe.save();
        recipeQueue.add('process', { recipeId: recipe._id, url });
        res.status(202).json(recipe);
    } catch (err) {
        next(err);
    }
};

exports.getAllRecipes = async (req, res, next) => {
    try {
        const recipes = await Recipe.find().sort({ createdAt: -1 });
        res.json(recipes);
    } catch (err) {
        next(err);
    }
};

exports.getRecipeById = async (req, res, next) => {
    try {
        const recipe = await Recipe.findById(req.params.id);
        if (!recipe) return res.status(404).json({ message: 'Recipe not found' });
        res.json(recipe);
    } catch (err) {
        next(err);
    }
};
