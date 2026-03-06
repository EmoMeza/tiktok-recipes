const Recipe = require('../models/Recipe.model');
const recipeQueue = require('../queue/recipe.queue');

exports.createRecipe = async (req, res, next) => {
    try {
        const url = req.body.url;

        if (!url) {
            return res.status(400).json({ message: 'URL is required' });
        }
        const recipe = new Recipe({ url });



        // TODO(human): implementar este endpoint
        // 1. Extraer `url` del body y validar que exista
        // 2. Crear un documento Recipe en MongoDB con la url (status queda 'pending' por defecto)
        // 3. Encolar el job en recipeQueue con: { recipeId: recipe._id, url }
        // 4. Responder con status 202 y el recipe creado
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
