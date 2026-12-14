import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    service: { type: String, required: true, trim: true, maxlength: 60 },
    severity: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
    status: { type: String, enum: ['Open', 'Investigating', 'Resolved'], default: 'Open' },
    description: { type: String, trim: true, maxlength: 500, default: '' }
  },
  { timestamps: true }
);

export default mongoose.model('Incident', incidentSchema);
