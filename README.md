# TikTok Recipes

Proyecto construido a partir de una solicitud simple: guardar recetas de videos de TikTok sin hacerlo a mano. Pegas el link, el sistema extrae el audio, lo transcribe, y una IA local devuelve la receta estructurada.

---

## ¿Qué hace?

1. Pegas un link de TikTok en el formulario
2. El backend descarga el audio con **yt-dlp**
3. **faster-whisper** (Whisper tiny, CPU) transcribe el audio en español
4. También extrae la descripción del video como contexto adicional
5. **Ollama** (qwen2.5:3b, local) lee la transcripción y devuelve la receta en JSON
6. La receta aparece en pantalla con título, ingredientes y pasos

Todo corre en Docker. No hay ninguna API de pago. No hay nada en la nube.

---

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular 17 (standalone components) |
| Backend | Node.js + Express |
| Base de datos | MongoDB (Mongoose) |
| Cola de jobs | BullMQ + Redis |
| Transcripción | faster-whisper (Whisper tiny, CPU) |
| Extracción de audio | yt-dlp |
| IA local | Ollama — qwen2.5:3b |
| Contenedores | Docker Compose (dev + prod) |

---

## Arquitectura

El flujo central usa el patrón **fire and forget con polling**. El endpoint no espera a que termine la IA — responde de inmediato y el trabajo pesado lo hace un worker en background.

```
POST /api/recipes
       |
       v
  Controller
  ├── guarda en MongoDB  (status: pending)
  ├── encola job en Redis
  └── responde 202 ya
       |
       v
  Worker (background)
  ├── yt-dlp   → descarga audio
  ├── Whisper  → transcribe a texto
  ├── Ollama   → extrae receta estructurada
  └── actualiza MongoDB  (status: done)
       |
       v
  Angular polling cada 3s → muestra resultado
```

---

## Levantar en desarrollo

**Requisitos:** Docker + Colima (o Docker Desktop), al menos 8 GB de RAM para Colima.

```bash
# Clonar y configurar entorno
cp .env.example .env

# Levantar todo (primera vez tarda: descarga modelos de Whisper y Ollama)
docker compose -f docker-compose.dev.yml up --build
```

El frontend queda en `http://localhost:4200` con hot reload.
El backend en `http://localhost:3000` con nodemon.

> Si usas Colima y tenés problemas de memoria: `colima stop && colima start --memory 8 --cpu 4`

---

## Variables de entorno

Copiá `.env.example` a `.env`. Un solo archivo alimenta tanto el compose de dev como el de prod.

```
COMPOSE_PROJECT_NAME=tiktok-recipes
MONGO_DB_NAME=tiktok_recipes
OLLAMA_MODEL=qwen2.5:3b
# ... ver .env.example para el resto
```

---

## Objetivo de aprendizaje

El objetivo real no era la app — era aprender construyéndola. Estos son los conceptos que se trabajaron durante el desarrollo:

### Worker pattern con BullMQ
Por qué no podés hacer todo en un endpoint HTTP cuando el trabajo tarda minutos. El patrón cola + worker + polling resuelve los timeouts de HTTP y desacopla la recepción del procesamiento.

### Mongoose: Schema, Model y conexión global
La diferencia entre `new Recipe()` (RAM) y `.save()` (MongoDB). Cómo Mongoose mantiene una conexión global al proceso — no hay que pasarla como parámetro a cada función.

### Nombres en BullMQ
`new Queue('recipes')` y `new Worker('recipes', ...)` deben coincidir. El primer argumento de `queue.add('process', datos)` es el tipo de job, no el nombre de la cola. Un error silencioso clásico.

### Observable vs subscribe en Angular
`http.get()` no hace ninguna petición — define una. `.subscribe()` es lo que la ejecuta. El servicio devuelve el Observable sin suscribirse porque el componente es quien decide qué hacer con el resultado.

### Comunicación entre componentes Angular
`@Input()` para que el padre le pase datos al hijo. `@Output()` + `EventEmitter` para que el hijo le avise al padre. El hermano no puede hablarle directamente al otro hermano — todo pasa por el padre.

### Shorthand ES6 y contratos JSON
`{ url }` es azúcar para `{ url: url }`. Lo que tiene que coincidir entre frontend y backend es la **clave** del JSON, no el nombre de la variable local.

### Docker Compose dev vs prod
Dev usa volume mounts + nodemon/ng serve para hot reload. Prod construye imágenes completas. Un solo `.env` vía `COMPOSE_PROJECT_NAME` alimenta ambos compose files.

---

## Lo que no se hizo (y está bien)

El objetivo era que funcionara de punta a punta, no que quedara bonito. El frontend es funcional pero básico — no hubo trabajo en diseño, estilos ni UX. La receta llega, se muestra, misión cumplida.

---

> Construido en una sesión de aprendizaje · marzo 2026
