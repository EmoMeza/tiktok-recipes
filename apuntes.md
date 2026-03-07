# Apuntes de aprendizaje — Stack MEAN con Docker
### Proyecto: tiktok-recipes | Fecha: marzo 2026

---

## 1. ¿Qué es un Worker? (BullMQ)

### La analogía del restaurante

Imagina un restaurante:

- **Mesero (controller):** recibe el pedido del cliente y lo anota en una comanda. No se pone a cocinar. Devuelve al cliente un número de ticket y le dice "listo, ya te avisamos".
- **Comanda (cola Redis):** es la lista de pedidos pendientes. Persiste aunque el mesero se vaya a atender otra mesa.
- **Cocinero (worker):** está en la cocina escuchando la comanda. Toma cada pedido y lo procesa a su ritmo, sin bloquear al mesero.

En el proyecto esto se ve exactamente así:

```
POST /api/recipes
     |
     v
controller (mesero)
  - guarda el documento en MongoDB con status: 'pending'
  - mete el job en Redis: recipeQueue.add('process', { recipeId, url })
  - responde 202 inmediatamente al cliente
     |
     v
worker (cocinero) — corre en background
  - descarga el audio con yt-dlp
  - transcribe con Whisper
  - extrae la receta con Ollama
  - actualiza MongoDB con status: 'done'
```

### Por que no hacer todo en el endpoint

Si el controller esperara a que termine `yt-dlp` + Whisper + Ollama antes de responder, el cliente esperaría varios **minutos**. HTTP tiene timeouts (el navegador o el proxy cortan la conexión a los 30-60 segundos). La experiencia sería terrible.

La solución es el patrón **fire and forget con polling**:

1. `POST /api/recipes` → respuesta inmediata `202 Accepted` con el documento recién creado.
2. El cliente recibe el `_id` de la receta.
3. El cliente hace `GET /api/recipes/:id` cada N segundos hasta que `status === 'done'`.

### El código real del controller

```js
// backend/src/controllers/recipe.controller.js
exports.createRecipe = async (req, res, next) => {
  const url = req.body.url;

  const recipe = new Recipe({ tiktokUrl: url });
  await recipe.save();                                         // guarda en Mongo
  recipeQueue.add('process', { recipeId: recipe._id, url });  // encola en Redis
  res.status(202).json(recipe);                               // responde ya
};
```

### El worker en background

```js
// backend/src/jobs/recipe.processor.js
const worker = new Worker('recipes', async (job) => {
  const { recipeId, url } = job.data;

  await Recipe.findByIdAndUpdate(recipeId, { status: 'processing' });
  // ... descarga, transcripción, extracción ...
  await Recipe.findByIdAndUpdate(recipeId, { ...recipeData, status: 'done' });
}, { connection });
```

---

## 2. Mongoose: Schema, Model y .save()

### El Schema define la forma del documento

El Schema es como un "molde" que describe qué campos tiene un documento, de qué tipo son y si son obligatorios.

```js
// backend/src/models/Recipe.model.js
const RecipeSchema = new mongoose.Schema({
  tiktokUrl: { type: String, required: true },
  status:    { type: String, enum: ['pending', 'processing', 'done', 'error'], default: 'pending' },
  title:     { type: String },
  // ...
}, { timestamps: true }); // agrega createdAt y updatedAt automáticamente
```

### mongoose.model() genera una clase

`mongoose.model('Recipe', RecipeSchema)` hace dos cosas:
1. Crea una clase JavaScript con constructor.
2. La vincula con la colección `recipes` en MongoDB (pluraliza el nombre en minúscula).

```js
module.exports = mongoose.model('Recipe', RecipeSchema);
```

### new Recipe() instancia en memoria, .save() lo persiste

```js
const recipe = new Recipe({ tiktokUrl: url });
// En este punto "recipe" solo existe en la RAM del proceso Node.
// MongoDB todavía no sabe nada.

await recipe.save();
// Ahora sí se escribe en la base de datos.
// Además, recipe._id ya existe (Mongoose lo genera antes de guardar).
```

### La conexion global: no hay que pasarla

Cuando el servidor arranca llama a `mongoose.connect(...)` una sola vez:

```js
// backend/src/config/db.js
const connectDB = async () => {
  await mongoose.connect(process.env.MONGO_URI);
};
```

Mongoose guarda esa conexion internamente. Todos los modelos que se usen después — en controllers, en workers, en cualquier archivo — usan esa misma conexion sin que tengas que pasarla como parametro. Es una conexion **global al proceso**.

### Nombre del campo en el Schema vs nombre de variable local

Esto confunde al principio. Son cosas distintas:

```js
// El campo en MongoDB se llama "tiktokUrl" (definido en el Schema)
const recipe = new Recipe({ tiktokUrl: url });
//                          ^^^^^^^^^  ^^^
//                          clave del  variable local (puede llamarse
//                          Schema     como quieras en tu código JS)
```

Si en el controller la variable se llamara `link` en vez de `url`, seguiría siendo lo mismo:

```js
const link = req.body.url;
const recipe = new Recipe({ tiktokUrl: link }); // igual de válido
```

Lo que importa es la clave del objeto que le pasas al constructor, no el nombre de la variable.

---

## 3. BullMQ: Queue vs Worker y nombres de jobs

### Queue y Worker deben usar el mismo nombre de cola

```js
// recipe.queue.js — define la cola
const recipeQueue = new Queue('recipes', { connection });

// recipe.processor.js — escucha esa cola
const worker = new Worker('recipes', async (job) => { ... }, { connection });
//                         ^^^^^^^^
//                         tiene que coincidir exactamente
```

Si los nombres no coinciden, el worker no ve los jobs que mete la cola. Es un error silencioso que puede costar tiempo encontrar.

### recipeQueue.add(nombreJob, datos)

```js
recipeQueue.add('process', { recipeId: recipe._id, url });
//              ^^^^^^^^^   ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
//              nombre del  datos que recibe el worker
//              job         en job.data
```

El primer argumento es el **nombre del tipo de job**, no el nombre de la cola. Sirve para diferenciar distintos tipos de trabajo dentro de la misma cola. Por ejemplo, podrías tener:

```js
recipeQueue.add('process', { recipeId, url });   // procesar un video
recipeQueue.add('cleanup', { recipeId });         // limpiar archivos viejos
```

Y en el worker decidir qué hacer según `job.name`.

### Redis es temporal, MongoDB es permanente

| | Redis | MongoDB |
|---|---|---|
| Rol | Cola de jobs pendientes | Base de datos de recetas |
| Duracion del dato | Hasta que el worker lo procesa | Permanente |
| Si se reinicia | Los jobs pueden perderse* | Los documentos persisten |
| Usado por | BullMQ (Queue y Worker) | Mongoose (modelos) |

*BullMQ tiene modos para hacer los jobs durables, pero por defecto son efimeros.

---

## 4. Observable vs .subscribe() en Angular

### Observable = definir. .subscribe() = ejecutar.

Un Observable es como una **receta de cocina**: describe los pasos a seguir, pero no hace nada hasta que alguien la ejecuta.

```ts
// Esto NO hace ninguna peticion HTTP. Solo define "qué harías si alguien lo ejecuta".
const peticion$ = this.http.get<Recipe[]>('/api/recipes');

// Esto SÍ dispara la peticion.
peticion$.subscribe(data => console.log(data));
```

### Comparación con Python

En Python, llamar una función la ejecuta de inmediato:

```python
# Python: esto ejecuta la petición ahora mismo
respuesta = requests.get('http://api/recipes')
```

En Angular, `http.get()` devuelve un Observable que no hace nada todavía:

```ts
// Angular: esto NO ejecuta nada
const obs = this.http.get('/api/recipes');

// Esto SÍ ejecuta la petición
obs.subscribe(data => console.log(data));
```

### Por qué el servicio devuelve Observables sin suscribirse

El servicio no sabe qué va a hacer el componente con el resultado. Solo define cómo obtenerlo. Es el **componente** quien decide:

```ts
// recipe.service.ts — solo define, no ejecuta
getAll(): Observable<Recipe[]> {
  return this.http.get<Recipe[]>(this.apiUrl);
}

// recipe-list.component.ts — decide qué hacer con el resultado
this.recipeService.getAll().subscribe(data => {
  this.recipes = data;  // guarda en la propiedad del componente
});
```

Si el servicio se suscribiera internamente, el componente no podría reaccionar al resultado, cancelar la petición ni manejar errores a su manera.

### La forma completa de .subscribe()

```ts
this.recipeService.submitUrl(this.url).subscribe({
  next: (recipe) => {
    // se ejecuta cuando llegan datos
    this.submitted.emit(recipe);
    this.loading = false;
  },
  error: (err) => {
    // se ejecuta si hay un error HTTP
    console.error(err);
    this.loading = false;
  },
  complete: () => {
    // se ejecuta cuando el Observable termina (opcional)
  }
});
```

---

## 5. HTTP body y shorthand de ES6

### { url } es shorthand de { url: url }

ES6 introdujo una forma abreviada para construir objetos cuando la clave y la variable tienen el mismo nombre:

```ts
const url = 'https://tiktok.com/...'

// Forma larga (equivalentes)
{ url: url }

// Forma corta (shorthand de ES6)
{ url }
```

En el servicio de Angular:

```ts
// recipe.service.ts
submitUrl(url: string): Observable<Recipe> {
  return this.http.post<Recipe>(this.apiUrl, { url });
  //                                          ^^^^^
  //                          equivale a: { url: url }
  //                          El JSON que viaja al servidor es: { "url": "https://..." }
}
```

### Lo que tiene que coincidir es la clave del JSON

En el frontend la variable de TypeScript puede llamarse como quieras. Lo que importa es el nombre de la **clave** en el objeto JSON que se envia:

```ts
// Frontend — TypeScript
const miVariable = 'https://tiktok.com/...';
this.http.post(apiUrl, { url: miVariable });
// El JSON enviado es: { "url": "https://tiktok.com/..." }
```

```js
// Backend — Express
const url = req.body.url;  // extrae la clave "url" del JSON recibido
//                   ^^^
//                   esta clave tiene que coincidir con la del frontend
```

La variable local del backend (`url`) tampoco importa que coincida con nada del frontend. Solo importa la clave `"url"` del JSON.

### Flujo completo de un POST

```
Angular (component) → service.submitUrl(this.url)
                     → http.post('/api/recipes', { url })
                     → JSON: { "url": "https://..." }
                                    ↓
Express (backend)  → req.body.url
                   → const url = req.body.url  ← extrae la clave "url"
```

---

## 6. @Output, EventEmitter y comunicacion entre componentes

### La jerarquia de componentes

En este proyecto la jerarquia es:

```
HomeComponent (padre)
├── RecipeFormComponent (hijo — el formulario)
└── RecipeListComponent (hijo — la lista)
```

### @Input: el padre le pasa datos al hijo

```ts
// hijo
@Input() titulo: string = '';

// padre (template)
<app-hijo [titulo]="'Mis recetas'" />
```

### @Output + EventEmitter: el hijo avisa al padre

El hijo no puede modificar directamente al padre. En cambio, **emite un evento** y el padre decide qué hacer.

```ts
// recipe-form.component.ts (hijo)
@Output() submitted = new EventEmitter<Recipe>();

onSubmit() {
  this.recipeService.submitUrl(this.url).subscribe({
    next: (recipe) => {
      this.submitted.emit(recipe);  // avisa al padre con el dato
    }
  });
}
```

El padre escucha ese evento en el template con la sintaxis `(nombreEvento)="metodo($event)"`:

```html
<!-- home.component.html (padre) -->
<app-recipe-form (submitted)="onSubmitted($event)" />
<!--              ^^^^^^^^^   ^^^^^^^^^^^^^^^^^^^^^^^^
<!--              nombre del  método del padre que se ejecuta
<!--              @Output      $event contiene el Recipe emitido -->
```

```ts
// home.component.ts (padre)
onSubmitted(recipe: Recipe) {
  this.list.loadRecipes();  // refresca la lista al recibir el aviso
}
```

### Flujo real del proyecto

```
Usuario pega URL y hace clic en Enviar
        ↓
RecipeFormComponent.onSubmit()
  → llama a recipeService.submitUrl()
  → se suscribe al Observable
  → cuando llegan datos: submitted.emit(recipe)
        ↓
HomeComponent.onSubmitted(recipe)   ← recibe el evento del hijo
  → this.list.loadRecipes()
        ↓
RecipeListComponent.loadRecipes()   ← otro hijo, recibe la orden del padre
  → llama a recipeService.getAll()
  → actualiza this.recipes
  → Angular re-renderiza la lista
```

### Resumen de la comunicacion entre componentes

| Direccion | Mecanismo | Ejemplo |
|---|---|---|
| Padre → Hijo | `@Input()` | `[titulo]="texto"` |
| Hijo → Padre | `@Output()` + `EventEmitter` | `(submitted)="onSubmitted($event)"` |
| Entre hermanos | A traves del padre o un servicio compartido | — |

---

## Resumen rapido para repasar

| Concepto | Clave para recordar |
|---|---|
| Worker BullMQ | El controller encola y responde ya; el worker procesa en background |
| mongoose.save() | `new Model()` = RAM; `.save()` = MongoDB; la conexion es global |
| Cola vs Worker | El nombre de la cola debe coincidir entre `new Queue()` y `new Worker()` |
| Observable | `.subscribe()` es lo que ejecuta el request, no `http.get()` |
| Shorthand ES6 | `{ url }` == `{ url: url }`; lo que viaja al server es la clave del JSON |
| @Output | El hijo emite con `.emit()`; el padre escucha con `(evento)="metodo($event)"` |
