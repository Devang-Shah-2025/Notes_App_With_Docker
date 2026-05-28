import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import morgan from 'morgan';
import { connectDatabase } from './db.js';
import { seedTasks } from './seed.js';
import taskRoutes from './routes/taskRoutes.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'atlas-board-api',
    time: new Date().toISOString()
  });
});

app.use('/api/tasks', taskRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

app.use((error, req, res, next) => {
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Validation failed.',
      details: Object.values(error.errors).map((entry) => entry.message)
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id format.' });
  }

  console.error(error);
  res.status(500).json({ message: 'Server error.' });
});

const port = Number(process.env.PORT || 4000);

async function start() {
  await connectDatabase();
  await seedTasks();
  app.listen(port, () => {
    console.log(`Atlas Board API running on port ${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
