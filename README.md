# Atlas Board

Atlas Board is a Docker-first full-stack tutorial project that shows how to run MongoDB from the official Docker image and connect it to a real app.

The project includes a modern React dashboard, an Express API, and a MongoDB database container. The backend stores tasks in MongoDB, the frontend manages the workspace, and Docker Compose ties everything together.

## What this project is about

This is a practical tutorial app built around the MongoDB Docker image. It demonstrates:

- how to pull and run the official MongoDB container
- how to connect a Node.js backend to that container through `MONGO_URI`
- how to persist app data in a named Docker volume
- how to run a frontend, backend, and database together with one command

The app itself is a polished task workspace for:

- tracking active work, upcoming deadlines, and completed items
- editing task details like tags, priority, due dates, and notes
- marking important items as favorites
- seeing summary stats at a glance

## Stack

- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MongoDB 7 official Docker image
- Orchestration: Docker Compose

## How MongoDB is integrated

The app uses the official `mongo:7` image as the database container.

- Docker Compose starts MongoDB and exposes it on port `27017`
- The backend connects with `mongodb://mongo:27017/atlas-board` inside the Compose network
- MongoDB data is stored in the `mongo_data` volume so it survives container restarts
- When the backend starts, it seeds a few starter tasks if the database is empty

You can also pull the image manually if you want to inspect it first:

```bash
docker pull mongo:7
```

## Run with Docker Compose

Start everything together:

```bash
docker compose up --build
```

Open these in your browser:

- Frontend: http://localhost:3000
- API health: http://localhost:4001/api/health

## Run the MongoDB container by itself

If you want to focus only on the database part of the tutorial, you can run MongoDB alone:

```bash
docker run -d --name atlas-mongo -p 27017:27017 -v atlas_mongo_data:/data/db mongo:7
```

Then point your backend at:

```bash
mongodb://localhost:27017/atlas-board
```

## Run locally without Docker

If you want to run the app outside containers, use separate terminals:

```bash
npm install
npm run dev -w backend
npm run dev -w frontend
```

For custom local runs, set `MONGO_URI` and `PORT` for the backend if needed.

## Project layout

- `backend` - Express API, MongoDB models, and seed data
- `frontend` - React dashboard and visual styling
- `docker-compose.yml` - MongoDB, backend, and frontend containers
