# Mi App React

Proyecto inicial usando Vite + React.

Instalación y ejecución:

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

Nota importante sobre modelos y API del navegador:

- face-api.js requiere descargar los archivos de modelos (weights). Coloca los modelos en `public/models`.
	Puedes obtenerlos desde los repositorios de face-api.js (tiny_face_detector_model-weights y face_expression_model-weights).
- La transcripción usa la Web Speech API, disponible en Chrome/Edge. Si el navegador no la soporta, verás un error.

Pasos recomendados tras clonar:

```bash
cd app
npm install
# Luego iniciar
npm run dev
```

Después, copia los modelos a `app/public/models` para que la detección funcione.
