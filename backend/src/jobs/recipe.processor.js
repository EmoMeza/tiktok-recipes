const { Worker } = require('bullmq');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const connection = require('../config/redis');
const Recipe = require('../models/Recipe.model');
const { extractRecipe } = require('../services/ollama.service');

const TRANSCRIBE_SCRIPT = path.join(__dirname, '../scripts/transcribe.py');

const worker = new Worker('recipes', async (job) => {
  const { recipeId, url } = job.data;
  const audioPath = `/tmp/recipe-${recipeId}.mp3`;

  await Recipe.findByIdAndUpdate(recipeId, { status: 'processing' });

  try {
    const description = execSync(`yt-dlp --print "%(description)s" "${url}"`)
      .toString()
      .trim();

    execSync(`yt-dlp -x --audio-format mp3 -o "${audioPath}" "${url}"`, { stdio: 'inherit' });

    const transcript = execSync(`python3 ${TRANSCRIBE_SCRIPT} "${audioPath}"`)
      .toString()
      .trim();

    const fullText = `${transcript}\n\nDescripción del video:\n${description}`;
    const recipeData = await extractRecipe(fullText);

    await Recipe.findByIdAndUpdate(recipeId, {
      ...recipeData,
      transcript,
      status: 'done',
    });
  } catch (err) {
    await Recipe.findByIdAndUpdate(recipeId, {
      status: 'error',
      errorMessage: err.message,
    });
    throw err;
  } finally {
    if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
  }
}, { connection });

module.exports = worker;
