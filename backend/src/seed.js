import Task from './models/Task.js';

const demoTasks = [
  {
    title: 'Design the onboarding dashboard',
    description: 'Create the first polished screen users see when they land in the app.',
    status: 'active',
    priority: 'high',
    tags: ['ui', 'product', 'launch'],
    dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3),
    favorite: true
  },
  {
    title: 'Wire MongoDB persistence through the API',
    description: 'Validate CRUD requests, schema rules, and startup seed behavior.',
    status: 'idea',
    priority: 'medium',
    tags: ['backend', 'database', 'docker'],
    dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
    favorite: false
  },
  {
    title: 'Ship the demo-ready task board',
    description: 'Balance layout, spacing, and card actions so the app feels finished.',
    status: 'done',
    priority: 'low',
    tags: ['frontend', 'polish'],
    dueDate: null,
    favorite: false
  }
];

export async function seedTasks() {
  const count = await Task.countDocuments();

  if (count === 0) {
    await Task.insertMany(demoTasks);
  }
}
