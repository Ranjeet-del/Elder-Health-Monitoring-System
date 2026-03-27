const express = require('express');
const router = express.Router();
const HealthData = require('../models/HealthData');
const Alert = require('../models/Alert');
const Patient = require('../models/Patient');
const { authenticate, authorize } = require('../middleware/authMiddleware');

// Helper to evaluate Health Data and create alerts
const evaluateHealthConditions = async (patientId, heartRate, oxygen, bloodPressure) => {
    const alerts = [];
    
    // Heart rate <50 or >110 -> Alert
    if (heartRate < 50 || heartRate > 110) {
        alerts.push({ patientId, type: 'Alert', message: `Abnormal Heart Rate detected: ${heartRate} bpm` });
    }
    
    // Oxygen <92 -> Critical
    if (oxygen < 92) {
        alerts.push({ patientId, type: 'Critical', message: `Critical Oxygen Level detected: ${oxygen}%` });
    }
    
    // BP >140/90 -> Warning
    if (bloodPressure) {
        const parts = bloodPressure.split('/');
        if (parts.length === 2) {
            const systolic = parseInt(parts[0]);
            const diastolic = parseInt(parts[1]);
            if (systolic > 140 || diastolic > 90) {
                alerts.push({ patientId, type: 'Warning', message: `High Blood Pressure detected: ${bloodPressure}` });
            }
        }
    }

    if (alerts.length > 0) {
        await Alert.insertMany(alerts);
    }

    return alerts;
};


// POST /api/health (Care Manager only)
router.post('/health', authenticate, authorize(['Care Manager']), async (req, res) => {
    try {
        const { patientId, heartRate, oxygen, bloodPressure } = req.body;
        
        if (!patientId || heartRate === undefined || oxygen === undefined || !bloodPressure) {
            return res.status(400).json({ message: 'Missing required health data.' });
        }

        // Verify patient exists
        const patient = await Patient.findById(patientId);
        if (!patient) {
            return res.status(404).json({ message: 'Patient not found.' });
        }

        // Save health data
        const healthData = new HealthData({ patientId, heartRate, oxygen, bloodPressure });
        await healthData.save();

        // Run Core Logic to check for exceptions and generate Alerts
        const newAlerts = await evaluateHealthConditions(patientId, heartRate, oxygen, bloodPressure);

        res.status(201).json({ message: 'Health data saved successfully', data: healthData, alerts: newAlerts });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// GET /api/patient/:id (Any authenticated user viewing the patient data)
router.get('/patient/:id', authenticate, async (req, res) => {
    try {
        const patient = await Patient.findById(req.params.id);
        if (!patient) return res.status(404).json({ message: 'Patient not found' });
        
        // Fetch recent health data for the patient
        const healthHistory = await HealthData.find({ patientId: req.params.id }).sort({ createdAt: -1 }).limit(50);
        
        // Fetch alerts for this patient
        const alerts = await Alert.find({ patientId: req.params.id }).sort({ createdAt: -1 }).limit(20);

        res.json({ patient, history: healthHistory, alerts });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// GET /api/alerts (Any authenticated user can view alerts)
router.get('/alerts', authenticate, async (req, res) => {
    try {
        const query = {};
        if (req.query.patientId) {
            query.patientId = req.query.patientId;
        }

        const alerts = await Alert.find(query).sort({ createdAt: -1 }).limit(50).populate('patientId', 'name');
        res.json(alerts);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// PATCH /api/alerts/:id/read (Mark alert as read)
router.patch('/alerts/:id/read', authenticate, async (req, res) => {
    try {
        const alert = await Alert.findByIdAndUpdate(req.params.id, { isRead: true }, { new: true });
        if (!alert) return res.status(404).json({ message: 'Alert not found' });
        res.json(alert);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// GET /api/patients (List all patients)
router.get('/patients', authenticate, async (req, res) => {
    try {
        const patients = await Patient.find().sort({ createdAt: -1 });
        res.json(patients);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// POST /api/patients (Care Manager only - create a patient)
router.post('/patients', authenticate, authorize(['Care Manager']), async (req, res) => {
    try {
        const { name, age, medicalHistory } = req.body;
        if (!name || !age) {
            return res.status(400).json({ message: 'Name and age are required.' });
        }
        const patient = new Patient({ name, age, medicalHistory: medicalHistory || 'None' });
        await patient.save();
        res.status(201).json({ message: 'Patient created successfully', patient });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// DELETE /api/patients/:id (Care Manager only)
router.delete('/patients/:id', authenticate, authorize(['Care Manager']), async (req, res) => {
    try {
        const patient = await Patient.findByIdAndDelete(req.params.id);
        if (!patient) return res.status(404).json({ message: 'Patient not found' });
        // Also clean up related data
        await HealthData.deleteMany({ patientId: req.params.id });
        await Alert.deleteMany({ patientId: req.params.id });
        res.json({ message: 'Patient and related data deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
