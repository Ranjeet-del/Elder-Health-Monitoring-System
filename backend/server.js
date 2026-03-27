const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const dataRoutes = require('./routes/data');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Routes
app.use('/auth', authRoutes);
app.use('/api', dataRoutes);

// Health check route
app.get('/', (req, res) => {
    res.json({ status: 'OK', message: 'Vitalis API Server is running' });
});

// Database Connection
async function connectDB() {
    const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/elder_health';

    try {
        // Try connecting to the configured MongoDB URI
        await mongoose.connect(mongoURI, {
            serverSelectionTimeoutMS: 3000
        });
        console.log('✅ Connected to MongoDB at', mongoURI);
    } catch (err) {
        console.log('⚠️  Local MongoDB not available, starting in-memory MongoDB...');
        try {
            const { MongoMemoryServer } = require('mongodb-memory-server');
            const mongod = await MongoMemoryServer.create();
            const memUri = mongod.getUri();
            await mongoose.connect(memUri);
            console.log('✅ Connected to in-memory MongoDB at', memUri);
            console.log('📝 Note: Data will be lost when the server stops. Install MongoDB for persistence.');
        } catch (memErr) {
            console.error('❌ Failed to start any MongoDB instance:', memErr.message);
            process.exit(1);
        }
    }
}

// Start Server
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`🚀 Server running on port ${PORT}`);
        console.log(`   API: http://localhost:${PORT}`);
    });
});
