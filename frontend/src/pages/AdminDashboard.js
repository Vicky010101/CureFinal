import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { 
    Stethoscope, 
    Users, 
    Home, 
    Clock, 
    CalendarDays, 
    CheckCircle, 
    XCircle, 
    Settings, 
    BarChart3, 
    UserPlus, 
    Shield, 
    Activity,
    MapPin,
    Phone,
    Mail,
    AlertTriangle,
    TrendingUp,
    TrendingDown
} from "lucide-react";
import { toast } from "sonner";
import QueueAdminPanel from "../components/QueueAdminPanel";
import API from "../api";
import { useNavigate } from "react-router-dom";

function AdminDashboard() {
    const navigate = useNavigate();
    const [queueToday, setQueueToday] = useState([]);
    const [doctorAvailability, setDoctorAvailability] = useState([]);
    const [homeVisits, setHomeVisits] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalPatients: 0,
        totalDoctors: 0,
        totalAppointments: 0,
        pendingHomeVisits: 0,
        todayAppointments: 0,
        activeQueue: 0
    });

    useEffect(() => {
        let isMounted = true;
        (async () => {
            try {
                await new Promise((r) => setTimeout(r, 300));
                if (!isMounted) return;
                
                // Load queue data
                setQueueToday([
                    { id: 11, patient: "Vikas Kumar", doctor: "Dr. Rao", time: "09:20", status: "Waiting", waitingTime: 15 },
                    { id: 12, patient: "Ananya Singh", doctor: "Dr. Shah", time: "09:40", status: "In Queue", waitingTime: 25 },
                    { id: 13, patient: "Rahul Verma", doctor: "Dr. Meera", time: "10:00", status: "Waiting", waitingTime: 35 },
                ]);
                
                setDoctorAvailability([
                    { id: 1, doctor: "Dr. Rao", available: true, specialization: "Cardiology", patients: 8 },
                    { id: 2, doctor: "Dr. Shah", available: false, specialization: "Dermatology", patients: 5 },
                    { id: 3, doctor: "Dr. Meera", available: true, specialization: "Pediatrics", patients: 12 },
                ]);

                // Load home visit requests
                const homeVisitsRes = await API.get('/home-visits');
                if (isMounted) {
                    setHomeVisits(homeVisitsRes.data.requests || []);
                }

                // Load appointments
                const appointmentsRes = await API.get('/appointments/admin');
                if (isMounted) {
                    setAppointments(appointmentsRes.data.appointments || []);
                }

                // Load users
                const usersRes = await API.get('/auth/users');
                if (isMounted) {
                    setUsers(usersRes.data.users || []);
                }

                // Calculate stats
                setStats({
                    totalPatients: users.filter(u => u.role === 'patient').length,
                    totalDoctors: users.filter(u => u.role === 'doctor').length,
                    totalAppointments: appointments.length,
                    pendingHomeVisits: homeVisits.filter(h => h.status === 'new').length,
                    todayAppointments: appointments.filter(a => a.date === new Date().toISOString().split('T')[0]).length,
                    activeQueue: queueToday.length
                });

            } catch (error) {
                console.error('Error loading admin data:', error);
                toast.error('Failed to load admin data');
            } finally {
                setLoading(false);
            }
        })();
        return () => {
            isMounted = false;
        };
    }, []);

    const updatePatientWaitingTime = async (patientId, newWaitingTime) => {
        // Skip API for mocked IDs (numbers) to avoid server 400/500
        if (typeof patientId === 'number') {
            setQueueToday(prev => prev.map(p => 
                p.id === patientId ? { ...p, waitingTime: newWaitingTime } : p
            ));
            return;
        }
        try {
            await API.post(`/queue/patient/${patientId}/waiting-time`, { waitingTime: newWaitingTime });
            setQueueToday(prev => prev.map(p => 
                p.id === patientId ? { ...p, waitingTime: newWaitingTime } : p
            ));
            toast.success('Waiting time updated');
        } catch (error) {
            toast.error('Failed to update waiting time');
        }
    };

    const handleHomeVisitAction = async (visitId, action) => {
        try {
            await API.post(`/home-visits/${visitId}/status`, { status: action });
            setHomeVisits(prev => prev.map(h => 
                h._id === visitId ? { ...h, status: action } : h
            ));
            toast.success(`Home visit request ${action}`);
        } catch (error) {
            toast.error(`Failed to ${action} home visit request`);
        }
    };

    const assignWaitingTimeToAppointment = async (appointmentId, waitingTime) => {
        try {
            await API.post(`/appointments/${appointmentId}/waiting-time`, { waitingTime });
            setAppointments(prev => prev.map(a => 
                a._id === appointmentId ? { ...a, waitingTime } : a
            ));
            toast.success('Waiting time assigned to appointment');
        } catch (error) {
            toast.error('Failed to assign waiting time');
        }
    };

    const toggleDoctorAvailability = async (doctorId, available) => {
        try {
            await API.post(`/doctor/${doctorId}/availability`, { available });
            setDoctorAvailability(prev => prev.map(d => 
                d.id === doctorId ? { ...d, available } : d
            ));
            toast.success(`Doctor ${available ? 'marked as available' : 'marked as unavailable'}`);
        } catch (error) {
            toast.error('Failed to update doctor availability');
        }
    };

    if (loading) {
        return <div className="container-responsive" style={{ paddingTop: 24 }}><p>Loading...</p></div>;
    }

    return (
        <div className="container-responsive" style={{ paddingTop: 24, paddingBottom: 24 }}>
            <div style={{ marginBottom: 24 }}>
                <h1 className="page-title">Admin Dashboard</h1>
                <p className="page-subtitle">Monitor and manage the entire healthcare system.</p>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-4" style={{ marginBottom: 24 }}>
                <motion.div layout className="card" style={{ background: 'linear-gradient(135deg, #0f766e 0%, #0b5f59 100%)', color: 'white' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                            <p style={{ fontSize: '14px', opacity: 0.9 }}>Total Patients</p>
                            <h3 style={{ fontSize: '24px', margin: '4px 0 0 0' }}>{stats.totalPatients}</h3>
                        </div>
                        <Users size={24} />
                    </div>
                </motion.div>

                <motion.div layout className="card" style={{ background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: 'white' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                            <p style={{ fontSize: '14px', opacity: 0.9 }}>Total Doctors</p>
                            <h3 style={{ fontSize: '24px', margin: '4px 0 0 0' }}>{stats.totalDoctors}</h3>
                        </div>
                        <Stethoscope size={24} />
                    </div>
                </motion.div>

                <motion.div layout className="card" style={{ background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)', color: 'white' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                            <p style={{ fontSize: '14px', opacity: 0.9 }}>Today's Appointments</p>
                            <h3 style={{ fontSize: '24px', margin: '4px 0 0 0' }}>{stats.todayAppointments}</h3>
                        </div>
                        <CalendarDays size={24} />
                    </div>
                </motion.div>

                <motion.div layout className="card" style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)', color: 'white' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                            <p style={{ fontSize: '14px', opacity: 0.9 }}>Active Queue</p>
                            <h3 style={{ fontSize: '24px', margin: '4px 0 0 0' }}>{stats.activeQueue}</h3>
                        </div>
                        <Activity size={24} />
                    </div>
                </motion.div>
            </div>

            <div className="grid grid-3">
                {/* Today's Queue */}
                <motion.div layout className="card">
                    <div className="card-header">
                        <h2 className="card-title">Today's Queue</h2>
                        <Users size={20} color="#0f766e" />
                    </div>
                    <ul className="card-list">
                        {queueToday.map((q) => (
                            <li key={q.id} className="list-item">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <div>
                                        <p style={{ fontWeight: 600 }}>{q.patient} → {q.doctor}</p>
                                        <p className="text-muted" style={{ fontSize: 14 }}>{q.time} • {q.status}</p>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <Clock size={16} />
                                        <input 
                                            type="number" 
                                            className="input" 
                                            style={{ width: 60, height: 32, fontSize: 12 }}
                                            value={q.waitingTime || 0}
                                            onChange={(e) => updatePatientWaitingTime(q.id, parseInt(e.target.value) || 0)}
                                            placeholder="min"
                                        />
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </motion.div>

                {/* Doctor Management */}
                <motion.div layout className="card">
                    <div className="card-header">
                        <h2 className="card-title">Doctor Management</h2>
                        <Stethoscope size={20} color="#0f766e" />
                    </div>
                    <ul className="card-list">
                        {doctorAvailability.map((d) => (
                            <li key={d.id} className="list-item">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <div>
                                        <p style={{ fontWeight: 600 }}>{d.doctor}</p>
                                        <p className="text-muted" style={{ fontSize: 12 }}>{d.specialization} • {d.patients} patients</p>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <span className={`badge ${d.available ? "badge-green" : "badge-red"}`}>
                                            {d.available ? "Available" : "Unavailable"}
                                        </span>
                                        <button 
                                            className="btn btn-outline" 
                                            style={{ padding: '4px 8px', fontSize: '12px' }}
                                            onClick={() => toggleDoctorAvailability(d.id, !d.available)}
                                        >
                                            {d.available ? 'Set Unavailable' : 'Set Available'}
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </motion.div>

                {/* Queue Controls */}
                <motion.div layout className="card">
                    <h2 className="card-title">Queue Controls</h2>
                    <p className="text-muted">Publish live queue updates for patients.</p>
                    <div style={{ marginTop: 12 }}>
                        <QueueAdminPanel />
                    </div>
                </motion.div>

                {/* Home Visit Requests */}
                <motion.div layout className="card">
                    <div className="card-header">
                        <h2 className="card-title">Home Visit Requests</h2>
                        <Home size={20} color="#0f766e" />
                    </div>
                    <ul className="card-list">
                        {homeVisits.map((h) => (
                            <li key={h._id} className="list-item">
                                <div>
                                    <p style={{ fontWeight: 600 }}>{h.patientName || 'Patient'}</p>
                                    <p className="text-muted" style={{ fontSize: 14 }}>
                                        <MapPin size={12} style={{ display: 'inline', marginRight: 4 }} />
                                        {h.address} • {h.status}
                                    </p>
                                    {h.notes && <p className="text-muted" style={{ fontSize: 12 }}>Notes: {h.notes}</p>}
                                </div>
                                {h.status === 'new' && (
                                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                                        <button 
                                            className="btn btn-sm btn-green" 
                                            onClick={() => handleHomeVisitAction(h._id, 'approved')}
                                            style={{ padding: '4px 8px', fontSize: 12 }}
                                        >
                                            <CheckCircle size={14} />
                                            Accept
                                        </button>
                                        <button 
                                            className="btn btn-sm btn-red" 
                                            onClick={() => handleHomeVisitAction(h._id, 'rejected')}
                                            style={{ padding: '4px 8px', fontSize: 12 }}
                                        >
                                            <XCircle size={14} />
                                            Reject
                                        </button>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                </motion.div>

                {/* Appointments */}
                <motion.div layout className="card">
                    <div className="card-header">
                        <h2 className="card-title">Appointments</h2>
                        <CalendarDays size={20} color="#0f766e" />
                    </div>
                    <ul className="card-list">
                        {appointments.map((a) => (
                            <li key={a._id} className="list-item">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <div>
                                        <p style={{ fontWeight: 600 }}>{a.patientName || 'Patient'} → {a.doctorName || 'Doctor'}</p>
                                        <p className="text-muted" style={{ fontSize: 14 }}>{a.date} • {a.time} • {a.status}</p>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <Clock size={16} />
                                        <input 
                                            type="number" 
                                            className="input" 
                                            style={{ width: 60, height: 32, fontSize: 12 }}
                                            value={a.waitingTime || 0}
                                            onChange={(e) => assignWaitingTimeToAppointment(a._id, parseInt(e.target.value) || 0)}
                                            placeholder="min"
                                        />
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </motion.div>

                {/* User Management */}
                <motion.div layout className="card">
                    <div className="card-header">
                        <h2 className="card-title">User Management</h2>
                        <Shield size={20} color="#0f766e" />
                    </div>
                    <ul className="card-list">
                        {users.slice(0, 5).map((user) => (
                            <li key={user._id} className="list-item">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <div>
                                        <p style={{ fontWeight: 600 }}>{user.name}</p>
                                        <p className="text-muted" style={{ fontSize: 12 }}>
                                            {user.email} • {user.role}
                                        </p>
                                    </div>
                                    <span className={`badge ${user.role === 'admin' ? 'badge-blue' : user.role === 'doctor' ? 'badge-green' : 'badge'}`}>
                                        {user.role}
                                    </span>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <button 
                        className="btn btn-primary" 
                        style={{ marginTop: 12, width: '100%' }}
                        onClick={() => navigate('/user-management')}
                    >
                        <UserPlus size={16} />
                        View All Users
                    </button>
                </motion.div>
            </div>

            {/* System Alerts */}
            <motion.div layout className="card" style={{ marginTop: 24 }}>
                <div className="card-header">
                    <h2 className="card-title">System Alerts</h2>
                    <AlertTriangle size={20} color="#f59e0b" />
                </div>
                <div style={{ display: 'grid', gap: 12 }}>
                    {stats.pendingHomeVisits > 0 && (
                        <div style={{ 
                            padding: 12, 
                            background: '#fef3c7', 
                            border: '1px solid #f59e0b', 
                            borderRadius: 8,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8
                        }}>
                            <AlertTriangle size={16} color="#f59e0b" />
                            <span style={{ color: '#92400e' }}>
                                {stats.pendingHomeVisits} home visit request(s) pending approval
                            </span>
                        </div>
                    )}
                    {stats.activeQueue > 10 && (
                        <div style={{ 
                            padding: 12, 
                            background: '#fee2e2', 
                            border: '1px solid #ef4444', 
                            borderRadius: 8,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8
                        }}>
                            <TrendingUp size={16} color="#ef4444" />
                            <span style={{ color: '#991b1b' }}>
                                High queue volume: {stats.activeQueue} patients waiting
                            </span>
                        </div>
                    )}
                    {doctorAvailability.filter(d => !d.available).length > 2 && (
                        <div style={{ 
                            padding: 12, 
                            background: '#fef3c7', 
                            border: '1px solid #f59e0b', 
                            borderRadius: 8,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8
                        }}>
                            <TrendingDown size={16} color="#f59e0b" />
                            <span style={{ color: '#92400e' }}>
                                {doctorAvailability.filter(d => !d.available).length} doctors currently unavailable
                            </span>
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
}

export default AdminDashboard;
