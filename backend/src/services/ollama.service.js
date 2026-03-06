const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:3b';

const PROMPT = (transcript) => `
Eres un asistente de extracción de recetas. Dado el siguiente transcript en español de un video de cocina, extrae la receta y devuélvela en JSON.
Todos los campos del JSON deben estar en español.

Transcript (en español):
${transcript}

Devuelve ÚNICAMENTE JSON válido con esta estructura exacta, sin texto adicional:
{
  "title": "nombre de la receta",
  "description": "descripción breve",
  "servings": null o número,
  "cookTime": null o "tiempo en texto",
  "ingredients": [
    { "name": "nombre del ingrediente", "quantity": "cantidad", "unit": "unidad o string vacío" }
  ],
  "steps": ["paso 1", "paso 2"]
}
`;

const extractRecipe = async (transcript) => {
  const response = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      prompt: PROMPT(transcript),
      stream: false,
      format: 'json',
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama request failed: ${response.statusText}`);
  }

  const data = await response.json();
  return JSON.parse(data.response);
};

module.exports = { extractRecipe };
