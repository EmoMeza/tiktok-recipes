const mongoose = require('mongoose');

const IngredientSchema = new mongoose.Schema({
  name:     { type: String, required: true },
  quantity: { type: String, default: '' },
  unit:     { type: String, default: '' },
}, { _id: false });

const RecipeSchema = new mongoose.Schema({
  tiktokUrl:    { type: String, required: true },
  status:       { type: String, enum: ['pending', 'processing', 'done', 'error'], default: 'pending' },
  errorMessage: { type: String },
  transcript:   { type: String },
  title:        { type: String },
  description:  { type: String },
  servings:     { type: Number },
  cookTime:     { type: String },
  ingredients:  { type: [IngredientSchema], default: [] },
  steps:        { type: [String], default: [] },
}, { timestamps: true });

module.exports = mongoose.model('Recipe', RecipeSchema);
