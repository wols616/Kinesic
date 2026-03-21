# Mi App React

Proyecto inicial usando Vite + React.

## Monorepo (frontend + backend)

Este workspace ahora incluye:

- `app/`: Frontend Vite + React
- `server/`: Backend Node.js + Express + MySQL (JWT + roles)

### Requisitos

- Node.js 18+
- MySQL 8+

### Base de datos

1) Crea la BD y tablas (según tu script):

```sql
CREATE DATABASE IF NOT EXISTS kinesic
	CHARACTER SET utf8mb4
	COLLATE utf8mb4_unicode_ci;

USE kinesic;

CREATE TABLE IF NOT EXISTS users (
	id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
	email VARCHAR(255) NOT NULL,
	username VARCHAR(50) NOT NULL,
	password_hash VARCHAR(255) NOT NULL,
	full_name VARCHAR(120) NULL,
	role ENUM('admin','cliente') NOT NULL DEFAULT 'cliente',
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY (id),
	UNIQUE KEY uq_users_email (email),
	UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS simulation_sessions (
	id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
	user_id BIGINT UNSIGNED NOT NULL,
	simulator VARCHAR(100) NOT NULL,
	started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
	finished_at TIMESTAMP NULL,
	metadata JSON NULL,
	PRIMARY KEY (id),
	KEY idx_sessions_user_id (user_id),
	KEY idx_sessions_simulator (simulator),
	CONSTRAINT fk_sessions_user
		FOREIGN KEY (user_id) REFERENCES users(id)
		ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS simulation_results (
	id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
	session_id BIGINT UNSIGNED NOT NULL,
	step INT NULL,
	question_id VARCHAR(80) NULL,
	response JSON NULL,
	score DECIMAL(10,4) NULL,
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY (id),
	KEY idx_results_session_id (session_id),
	KEY idx_results_created_at (created_at),
	CONSTRAINT fk_results_session
		FOREIGN KEY (session_id) REFERENCES simulation_sessions(id)
		ON DELETE CASCADE
) ENGINE=InnoDB;
```

2) Configura el backend creando `server/.env` basado en `server/.env.example`.

3) Crea el primer admin (solo si no existe ninguno):

```bash
cd server
npm install
npm run create-admin -- --email admin@demo.com --username admin --password "Admin12345!" --fullName "Admin"
```

### Levantar backend

```bash
cd server
npm install
npm run dev
```

### Levantar frontend

```bash
cd app
npm install
npm run dev
```

El frontend usa proxy de Vite para `/api` → `http://localhost:4000`.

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
