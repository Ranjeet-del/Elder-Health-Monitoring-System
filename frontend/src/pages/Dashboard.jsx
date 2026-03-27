import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Heart, Wind, Activity, Bell, ShieldAlert, LogOut, PlusCircle,
  UserPlus, Users, Clock, CheckCircle, AlertTriangle, XCircle,
  Eye, Zap, TrendingUp, ChevronDown
} from 'lucide-react';

const API = 'http://localhost:5000';

/* ======================== Toast System ======================== */
let toastId = 0;
function ToastContainer({ toasts, removeToast }) {
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`} onClick={() => removeToast(t.id)}>
          {t.type === 'success' && <CheckCircle size={18} />}
          {t.type === 'error' && <XCircle size={18} />}
          {t.type === 'warning' && <AlertTriangle size={18} />}
          {t.type === 'info' && <Eye size={18} />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}

/* ======================== Helper: Time Ago ======================== */
function timeAgo(dateStr) {
  const now = new Date();
  const d = new Date(dateStr);
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

/* ======================== Helper: Vital Status ======================== */
function getHeartStatus(hr) {
  if (hr < 50 || hr > 110) return 'critical';
  if (hr < 60 || hr > 100) return 'warning';
  return 'optimal';
}

function getOxygenStatus(o2) {
  if (o2 < 92) return 'critical';
  if (o2 < 95) return 'warning';
  return 'optimal';
}

function getBPStatus(bp) {
  if (!bp) return 'optimal';
  const parts = bp.split('/');
  if (parts.length !== 2) return 'optimal';
  const sys = parseInt(parts[0]);
  const dia = parseInt(parts[1]);
  if (sys > 140 || dia > 90) return 'warning';
  if (sys > 160 || dia > 100) return 'critical';
  return 'optimal';
}

const statusLabel = { optimal: 'Optimal', warning: 'Elevated', critical: 'Critical' };

/* ======================== Dashboard ======================== */
export default function Dashboard() {
  const role = localStorage.getItem('role') || 'Unknown';
  const name = localStorage.getItem('name') || 'User';
  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  // State
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientData, setPatientData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);

  // Form states
  const [healthForm, setHealthForm] = useState({ heartRate: '', oxygen: '', bloodPressure: '' });
  const [submitting, setSubmitting] = useState(false);

  // Add Patient Modal
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [newPatient, setNewPatient] = useState({ name: '', age: '', medicalHistory: '' });

  // Auth headers
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // Toast helpers
  const addToast = useCallback((message, type = 'info') => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  const removeToast = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  // ======================== API Calls ========================
  const fetchPatients = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/patients`, { headers });
      if (res.ok) {
        const data = await res.json();
        setPatients(data);
        if (data.length > 0 && !selectedPatient) {
          setSelectedPatient(data[0]._id);
        }
      }
    } catch { /* silent */ }
  }, [token]);

  const fetchPatientData = useCallback(async (id) => {
    if (!id) return;
    try {
      const res = await fetch(`${API}/api/patient/${id}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setPatientData(data);
      }
    } catch { /* silent */ }
  }, [token]);

  const fetchAlerts = useCallback(async () => {
    try {
      const url = selectedPatient
        ? `${API}/api/alerts?patientId=${selectedPatient}`
        : `${API}/api/alerts`;
      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } catch { /* silent */ }
  }, [token, selectedPatient]);

  // Initial load
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await fetchPatients();
      setLoading(false);
    };
    init();
  }, []);

  // When patient changes
  useEffect(() => {
    if (selectedPatient) {
      fetchPatientData(selectedPatient);
      fetchAlerts();
    }
  }, [selectedPatient]);

  // ======================== Actions ========================
  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
    window.location.reload();
  };

  const handleAddHealth = async (e) => {
    e.preventDefault();
    if (!selectedPatient) {
      addToast('Please select a patient first.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/api/health`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          patientId: selectedPatient,
          heartRate: Number(healthForm.heartRate),
          oxygen: Number(healthForm.oxygen),
          bloodPressure: healthForm.bloodPressure
        })
      });
      const data = await res.json();
      if (res.ok) {
        addToast('Health data recorded successfully!', 'success');
        if (data.alerts && data.alerts.length > 0) {
          data.alerts.forEach(a => {
            addToast(`${a.type}: ${a.message}`, a.type === 'Critical' ? 'error' : 'warning');
          });
        }
        setHealthForm({ heartRate: '', oxygen: '', bloodPressure: '' });
        fetchPatientData(selectedPatient);
        fetchAlerts();
      } else {
        addToast(data.message || 'Failed to record data.', 'error');
      }
    } catch {
      addToast('Server connection failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddPatient = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API}/api/patients`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: newPatient.name,
          age: Number(newPatient.age),
          medicalHistory: newPatient.medicalHistory || 'None'
        })
      });
      const data = await res.json();
      if (res.ok) {
        addToast(`Patient "${newPatient.name}" added successfully!`, 'success');
        setNewPatient({ name: '', age: '', medicalHistory: '' });
        setShowAddPatient(false);
        await fetchPatients();
        setSelectedPatient(data.patient._id);
      } else {
        addToast(data.message || 'Failed to add patient.', 'error');
      }
    } catch {
      addToast('Server connection failed.', 'error');
    }
  };

  const popEmergency = () => {
    addToast('🚨 EMERGENCY ALERT sent to Care Team and Family!', 'error');
  };

  // ======================== Derived Data ========================
  const latestHealth = patientData?.history?.[0] || null;
  const currentHR = latestHealth?.heartRate ?? '--';
  const currentO2 = latestHealth?.oxygen ?? '--';
  const currentBP = latestHealth?.bloodPressure ?? '--/--';

  const hrStatus = latestHealth ? getHeartStatus(latestHealth.heartRate) : 'optimal';
  const o2Status = latestHealth ? getOxygenStatus(latestHealth.oxygen) : 'optimal';
  const bpStatus = latestHealth ? getBPStatus(latestHealth.bloodPressure) : 'optimal';

  const unreadAlerts = alerts.filter(a => !a.isRead).length;

  // ======================== Render ========================
  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="loader">
          <div className="loader-dot"></div>
          <div className="loader-dot"></div>
          <div className="loader-dot"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {/* ============ HEADER ============ */}
      <header className="header-nav">
        <div className="header-left">
          <div>
            <h1 className="title-gradient sm">Vitalis</h1>
            <p className="sub-label">Welcome back, <strong style={{ color: 'var(--text-main)' }}>{name}</strong></p>
          </div>
        </div>
        <div className="header-actions">
          <span className={`role-badge ${role === 'Care Manager' ? 'care-manager' : role === 'Parent' ? 'parent' : 'child'}`}>
            {role === 'Care Manager' ? <ShieldAlert size={14} /> : role === 'Parent' ? <Users size={14} /> : <Eye size={14} />}
            {role}
          </span>
          <button className="btn-icon" onClick={handleLogout} title="Logout">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      {/* ============ CHILD READ-ONLY NOTICE ============ */}
      {role === 'Child' && (
        <div className="read-only-notice">
          <Eye size={18} />
          <span>You have <strong>read-only</strong> access. You can view health data and alerts.</span>
        </div>
      )}

      {/* ============ PATIENT BAR ============ */}
      <div className="glass-panel patient-bar">
        <div className="patient-selector">
          <Users size={20} color="var(--text-sub)" />
          {patients.length > 0 ? (
            <select
              id="patient-selector"
              value={selectedPatient || ''}
              onChange={e => setSelectedPatient(e.target.value)}
            >
              {patients.map(p => (
                <option key={p._id} value={p._id}>{p.name} — Age {p.age}</option>
              ))}
            </select>
          ) : (
            <span className="sub-label">No patients registered yet</span>
          )}
        </div>
        {role === 'Care Manager' && (
          <button
            className="btn-secondary btn-sm"
            onClick={() => setShowAddPatient(true)}
            style={{ width: 'auto' }}
          >
            <UserPlus size={16} /> Add Patient
          </button>
        )}
      </div>

      {/* ============ VITALS CARDS ============ */}
      <div className="stats-grid">
        <div className={`glass-panel vital-card heart`}>
          <div className="vital-header">
            <div className="vital-icon heart"><Heart color="#ef4444" size={22} /></div>
            <h3>Heart Rate</h3>
          </div>
          <div className="vital-value">{currentHR} <span className="vital-unit">bpm</span></div>
          <div className={`vital-status ${hrStatus}`}>
            <span className={`status-dot ${hrStatus}`}></span>
            {statusLabel[hrStatus]}
          </div>
        </div>

        <div className={`glass-panel vital-card oxygen`}>
          <div className="vital-header">
            <div className="vital-icon oxygen"><Wind color="#3b82f6" size={22} /></div>
            <h3>Oxygen Level</h3>
          </div>
          <div className="vital-value">{currentO2} <span className="vital-unit">%</span></div>
          <div className={`vital-status ${o2Status}`}>
            <span className={`status-dot ${o2Status}`}></span>
            {statusLabel[o2Status]}
          </div>
        </div>

        <div className={`glass-panel vital-card bp`}>
          <div className="vital-header">
            <div className="vital-icon bp"><Activity color="#f59e0b" size={22} /></div>
            <h3>Blood Pressure</h3>
          </div>
          <div className="vital-value" style={{ fontSize: '2.4rem' }}>{currentBP}</div>
          <div className={`vital-status ${bpStatus}`}>
            <span className={`status-dot ${bpStatus}`}></span>
            {statusLabel[bpStatus]}
          </div>
        </div>
      </div>

      {/* ============ MAIN LAYOUT ============ */}
      <div className="main-layout">

        {/* LEFT COLUMN */}
        <div>
          {/* Add Health Data (Care Manager only) */}
          {role === 'Care Manager' && (
            <div className="glass-panel form-panel">
              <h3 className="section-title">
                <PlusCircle size={20} color="var(--primary)" /> Record Health Data
              </h3>
              <form onSubmit={handleAddHealth}>
                <div className="form-grid">
                  <div className="input-group">
                    <label>Heart Rate (bpm)</label>
                    <input
                      id="input-heartrate"
                      type="number"
                      placeholder="72"
                      required
                      min="1"
                      max="300"
                      value={healthForm.heartRate}
                      onChange={e => setHealthForm({ ...healthForm, heartRate: e.target.value })}
                    />
                  </div>
                  <div className="input-group">
                    <label>Oxygen (%)</label>
                    <input
                      id="input-oxygen"
                      type="number"
                      placeholder="98"
                      required
                      min="1"
                      max="100"
                      value={healthForm.oxygen}
                      onChange={e => setHealthForm({ ...healthForm, oxygen: e.target.value })}
                    />
                  </div>
                  <div className="input-group">
                    <label>Blood Pressure</label>
                    <input
                      id="input-bp"
                      type="text"
                      placeholder="120/80"
                      required
                      value={healthForm.bloodPressure}
                      onChange={e => setHealthForm({ ...healthForm, bloodPressure: e.target.value })}
                    />
                  </div>
                  <button
                    id="btn-record-health"
                    type="submit"
                    disabled={submitting || !selectedPatient}
                    style={{ opacity: (submitting || !selectedPatient) ? 0.6 : 1 }}
                  >
                    {submitting ? 'Saving...' : <><Zap size={16} /> Record</>}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Health History Table */}
          <div className="glass-panel history-panel">
            <h3 className="section-title">
              <TrendingUp size={20} color="var(--accent)" /> Health History
            </h3>
            {patientData?.history?.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>Date & Time</th>
                      <th>Heart Rate</th>
                      <th>Oxygen</th>
                      <th>Blood Pressure</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patientData.history.map((entry, i) => (
                      <tr key={entry._id} style={{ animation: `fadeSlideUp 0.3s ease ${i * 0.05}s both` }}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Clock size={14} color="var(--text-muted)" />
                            <div>
                              <div style={{ fontSize: '0.85rem' }}>
                                {new Date(entry.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {new Date(entry.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`data-badge ${getHeartStatus(entry.heartRate)}`}>
                            <Heart size={12} /> {entry.heartRate} bpm
                          </span>
                        </td>
                        <td>
                          <span className={`data-badge ${getOxygenStatus(entry.oxygen)}`}>
                            <Wind size={12} /> {entry.oxygen}%
                          </span>
                        </td>
                        <td>
                          <span className={`data-badge ${getBPStatus(entry.bloodPressure)}`}>
                            <Activity size={12} /> {entry.bloodPressure}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <TrendingUp size={48} />
                <h3>No Health Records</h3>
                <p>{role === 'Care Manager' ? 'Start recording health data using the form above.' : 'No data has been recorded for this patient yet.'}</p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (Sidebar) */}
        <div className="sidebar-section">

          {/* Emergency Button (Parent only) */}
          {role === 'Parent' && (
            <div className="glass-panel emergency-panel">
              <div className="emergency-label">
                <ShieldAlert size={16} /> Emergency Assistance
              </div>
              <button className="emergency-button" onClick={popEmergency} id="btn-emergency">
                <ShieldAlert size={28} />
                <span>SOS</span>
              </button>
              <p className="emergency-hint">
                Press in case of breathing difficulty, severe pain, falls, or any life-threatening situation.
              </p>
            </div>
          )}

          {/* Alerts Panel */}
          <div className="glass-panel alerts-panel">
            <h3 className="section-title" style={{ marginBottom: '1rem' }}>
              <Bell size={18} color="var(--warning)" />
              Alerts
              {unreadAlerts > 0 && (
                <span style={{
                  background: 'var(--danger)',
                  color: '#fff',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '50px',
                  marginLeft: '0.25rem'
                }}>{unreadAlerts}</span>
              )}
            </h3>

            {alerts.length > 0 ? (
              <div style={{ maxHeight: '500px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                {alerts.map((alert, i) => (
                  <div
                    key={alert._id}
                    className={`alert-item ${alert.type} ${!alert.isRead ? 'unread' : ''}`}
                    style={{ animation: `fadeSlideUp 0.3s ease ${i * 0.05}s both` }}
                  >
                    <div className="alert-meta">
                      <span className={`alert-type ${alert.type}`}>
                        {alert.type === 'Critical' ? <XCircle size={12} /> : <AlertTriangle size={12} />}
                        {' '}{alert.type}
                      </span>
                      <span className="alert-time">{timeAgo(alert.createdAt)}</span>
                    </div>
                    <p className="alert-message">{alert.message}</p>
                    {alert.patientId?.name && (
                      <p className="alert-patient">Patient: {alert.patientId.name}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="alerts-empty">
                <Bell size={40} />
                <p>No alerts for this patient</p>
              </div>
            )}

            {(role === 'Child' || role === 'Parent') && (
              <p style={{ color: 'var(--primary)', fontSize: '0.8rem', textAlign: 'center', marginTop: '1rem', opacity: 0.7 }}>
                <Eye size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Monitoring active
              </p>
            )}
          </div>

          {/* Patient Info Card */}
          {patientData?.patient && (
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h3 className="section-title" style={{ fontSize: '0.95rem', marginBottom: '1rem' }}>
                <Users size={16} color="var(--accent)" /> Patient Info
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-sub)', fontSize: '0.85rem' }}>Name</span>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{patientData.patient.name}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-sub)', fontSize: '0.85rem' }}>Age</span>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{patientData.patient.age} years</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-sub)', fontSize: '0.85rem' }}>Medical History</span>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', textAlign: 'right', maxWidth: '60%' }}>
                    {patientData.patient.medicalHistory}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-sub)', fontSize: '0.85rem' }}>Records</span>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{patientData.history?.length || 0} entries</span>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ============ ADD PATIENT MODAL ============ */}
      {showAddPatient && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowAddPatient(false); }}>
          <div className="glass-panel modal-card">
            <h2 className="section-title">
              <UserPlus size={22} color="var(--primary)" /> Add New Patient
            </h2>
            <form onSubmit={handleAddPatient}>
              <div className="input-group">
                <label>Patient Name</label>
                <input
                  id="new-patient-name"
                  type="text"
                  placeholder="e.g., Rajesh Kumar"
                  required
                  value={newPatient.name}
                  onChange={e => setNewPatient({ ...newPatient, name: e.target.value })}
                />
              </div>
              <div className="input-group">
                <label>Age</label>
                <input
                  id="new-patient-age"
                  type="number"
                  placeholder="e.g., 72"
                  required
                  min="1"
                  max="150"
                  value={newPatient.age}
                  onChange={e => setNewPatient({ ...newPatient, age: e.target.value })}
                />
              </div>
              <div className="input-group">
                <label>Medical History</label>
                <input
                  id="new-patient-history"
                  type="text"
                  placeholder="e.g., Diabetes, Hypertension"
                  value={newPatient.medicalHistory}
                  onChange={e => setNewPatient({ ...newPatient, medicalHistory: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowAddPatient(false)}>
                  Cancel
                </button>
                <button type="submit" id="btn-save-patient">
                  <UserPlus size={16} /> Save Patient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
