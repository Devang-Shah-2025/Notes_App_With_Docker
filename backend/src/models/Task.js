import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000
    },
    status: {
      type: String,
      enum: ['idea', 'active', 'done'],
      default: 'idea'
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    tags: {
      type: [String],
      default: []
    },
    dueDate: {
      type: Date,
      default: null
    },
    favorite: {
      type: Boolean,
      default: false
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

taskSchema.index({ favorite: -1, status: 1, dueDate: 1, createdAt: -1 });

taskSchema.pre('save', function syncCompletionState(next) {
  if (this.status === 'done' && !this.completedAt) {
    this.completedAt = new Date();
  }

  if (this.status !== 'done') {
    this.completedAt = null;
  }

  next();
});

const Task = mongoose.model('Task', taskSchema);

export default Task;
