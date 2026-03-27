const mongoose = require('mongoose');

const healthDataSchema = new mongoose.Schema({
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    heartRate: { type: Number, required: true },
    oxygen: { type: Number, required: true },
    bloodPressure: { type: String, required: true } // format "systolic/diastolic" e.g., "120/80"
}, { timestamps: true });

module.exports = mongoose.model('HealthData', healthDataSchema);
