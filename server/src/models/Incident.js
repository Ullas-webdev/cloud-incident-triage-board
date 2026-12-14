import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    author: {
      type: String,
      trim: true,
      maxlength: [40, 'Author must be 40 characters or fewer.'],
      default: 'Responder'
    },
    message: {
      type: String,
      required: [true, 'Note message is required.'],
      trim: true,
      maxlength: [300, 'Note must be 300 characters or fewer.']
    },
    kind: {
      type: String,
      enum: ['note', 'system'],
      default: 'note'
    }
  },
  { timestamps: true }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required.'],
      trim: true,
      maxlength: [100, 'Incident title must be 100 characters or fewer.']
    },
    service: {
      type: String,
      required: [true, 'Affected service is required.'],
      trim: true,
      maxlength: [60, 'Affected service must be 60 characters or fewer.']
    },
    severity: {
      type: String,
      enum: { values: ['Low', 'Medium', 'High', 'Critical'], message: 'Choose a valid severity.' },
      default: 'Medium'
    },
    status: {
      type: String,
      enum: { values: ['Open', 'Investigating', 'Resolved'], message: 'Choose a valid status.' },
      default: 'Open'
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: [40, 'Assignee must be 40 characters or fewer.'],
      default: 'Unassigned'
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be 500 characters or fewer.'],
      default: ''
    },
    notes: {
      type: [noteSchema],
      default: []
    }
  },
  { timestamps: true }
);

export default mongoose.model('Incident', incidentSchema);
