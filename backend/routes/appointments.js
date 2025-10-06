const express = require("express");
const router = express.Router();
const Appointment = require("../models/Appointment");
const User = require("../models/User");
const { auth, roleCheck } = require("../middleware/auth");

// Create appointment
router.post("/", auth, async (req, res) => {
  try {
    const { doctorId, facilityId, date, time, reason } = req.body;

    // Validate required fields
    if (!doctorId || !date || !time) {
      return res.status(400).json({ msg: "Doctor, date, and time are required" });
    }

    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      return res.status(400).json({ msg: "Invalid date format. Use YYYY-MM-DD" });
    }

    // Check if date is not in the past
    const selectedDate = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
      return res.status(400).json({ msg: "Cannot book appointments for past dates" });
    }

    // Check if doctor exists
    const doctor = await User.findById(doctorId);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(400).json({ msg: "Invalid doctor selected" });
    }

    // Check for existing appointment at same time with same doctor
    const existingAppointment = await Appointment.findOne({
      doctorId,
      date,
      time,
      status: { $in: ['confirmed', 'pending'] }
    });

    if (existingAppointment) {
      return res.status(400).json({ msg: "This time slot is already booked. Please select another time." });
    }

    // Generate token number for the day
    const latest = await Appointment.find({ date, doctorId }).sort({ token: -1 }).limit(1);
    const nextToken = latest.length ? (latest[0].token || 0) + 1 : 1;

    // Create appointment
    const appointment = await Appointment.create({
      patientId: req.user.id,
      doctorId,
      facilityId,
      date,
      time,
      reason: reason || '',
      token: nextToken,
      status: "confirmed",
      waitingTime: 0
    });

    // Populate doctor name for response
    await appointment.populate('doctorId', 'name');

    // Send confirmation email to patient
    const patient = await User.findById(req.user.id);
    const doctorName = appointment.doctorId.name;
    const waitingTime = appointment.waitingTime || 0;
    const { sendAppointmentConfirmation } = require('../utils/mailer');
    if (patient && patient.email) {
      sendAppointmentConfirmation({
        to: patient.email,
        patientName: patient.name,
        doctorName,
        waitingTime
      }).catch(e => console.error('Email send error:', e));
    }

    res.status(201).json({
      appointment: {
        ...appointment.toObject(),
        doctorName: appointment.doctorId.name
      }
    });
  } catch (e) {
    console.error('Appointment creation error:', e);
    res.status(500).json({ msg: "Server error" });
  }
});

// My appointments
router.get("/me", auth, async (req, res) => {
  try {
    const appts = await Appointment.find({ patientId: req.user.id })
      .populate('doctorId', 'name')
      .sort({ date: 1, time: 1 });

    const appointmentsWithNames = appts.map(apt => ({
      id: apt._id,
      patientName: req.user.name,
      doctorName: apt.doctorId?.name || 'Unknown Doctor',
      date: apt.date,
      time: apt.time,
      status: apt.status,
      waitingTime: apt.waitingTime || 0,
      reason: apt.reason,
      token: apt.token
    }));

    res.json({ appointments: appointmentsWithNames });
  } catch (e) {
    console.error('Get appointments error:', e);
    res.status(500).json({ msg: "Server error" });
  }
});

// Admin: Get all appointments
router.get("/admin", auth, roleCheck("admin"), async (req, res) => {
  try {
    const appts = await Appointment.find()
      .populate('patientId', 'name')
      .populate('doctorId', 'name')
      .sort({ date: 1, time: 1 });

    const appointmentsWithNames = appts.map(apt => ({
      _id: apt._id,
      patientName: apt.patientId?.name || 'Unknown Patient',
      doctorName: apt.doctorId?.name || 'Unknown Doctor',
      date: apt.date,
      time: apt.time,
      status: apt.status,
      waitingTime: apt.waitingTime || 0,
      reason: apt.reason,
      token: apt.token
    }));

    res.json({ appointments: appointmentsWithNames });
  } catch (e) {
    console.error('Admin appointments error:', e);
    res.status(500).json({ msg: "Server error" });
  }
});

// Doctor: Get my appointments
router.get("/doctor/me", auth, roleCheck("doctor", "admin"), async (req, res) => {
  try {
    const appts = await Appointment.find({ doctorId: req.user.id })
      .populate('patientId', 'name')
      .sort({ date: 1, time: 1 });

    const appointmentsForDoctor = appts.map(apt => ({
      _id: apt._id,
      patientName: apt.patientId?.name || 'Unknown Patient',
      date: apt.date,
      time: apt.time,
      status: apt.status,
      waitingTime: apt.waitingTime || 0,
      reason: apt.reason,
      token: apt.token
    }));

    res.json({ appointments: appointmentsForDoctor });
  } catch (e) {
    console.error('Doctor appointments error:', e);
    res.status(500).json({ msg: "Server error" });
  }
});

// Cancel appointment (patient can cancel their own, doctor can cancel their appointments)
router.patch("/:id/cancel", auth, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ msg: "Appointment not found" });
    }

    // Check if user has permission to cancel this appointment
    const isPatient = appointment.patientId.toString() === req.user.id;
    const isDoctor = appointment.doctorId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isPatient && !isDoctor && !isAdmin) {
      return res.status(403).json({ msg: "You don't have permission to cancel this appointment" });
    }

    // Check if appointment can be cancelled (not completed or already cancelled)
    if (appointment.status === 'completed' || appointment.status === 'cancelled') {
      return res.status(400).json({ msg: "Cannot cancel a completed or already cancelled appointment" });
    }

    // Update appointment status
    appointment.status = 'cancelled';
    await appointment.save();

    // Populate patient and doctor info
    await appointment.populate('patientId', 'name email');
    await appointment.populate('doctorId', 'name');

    // Send cancellation email to patient
    const patient = appointment.patientId;
    const doctor = appointment.doctorId;
    const patientName = patient?.name || 'Patient';
    const doctorName = doctor?.name || 'Doctor';
    const date = appointment.date;
    const time = appointment.time;
    const to = patient?.email;

    // Use mailer utility
    const { sendAppointmentCancellationByDoctor, sendAppointmentCancellationByPatient } = require('../utils/mailer');

    let emailPromise = null;
    if (to) {
      if (isDoctor) {
        // Doctor cancelled
        emailPromise = sendAppointmentCancellationByDoctor({
          to,
          patientName,
          doctorName,
          date,
          time
        });
      } else {
        // Patient or admin cancelled (treat as patient)
        emailPromise = sendAppointmentCancellationByPatient({
          to,
          patientName,
          doctorName,
          date,
          time
        });
      }
      emailPromise.catch(e => console.error('Cancel email send error:', e));
    }

    res.json({
      msg: "Appointment cancelled successfully.",
      appointment: {
        ...appointment.toObject(),
        patientName,
        doctorName
      }
    });
  } catch (e) {
    console.error('Cancel appointment error:', e);
    res.status(500).json({ msg: "Server error" });
  }
});

// Complete appointment (doctor can mark their appointments as completed)
router.patch("/:id/complete", auth, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ msg: "Appointment not found" });
    }

    // Check if user has permission to complete this appointment
    const isDoctor = appointment.doctorId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isDoctor && !isAdmin) {
      return res.status(403).json({ msg: "Only the assigned doctor can complete this appointment" });
    }

    // Check if appointment can be completed (not already completed or cancelled)
    if (appointment.status === 'completed' || appointment.status === 'cancelled') {
      return res.status(400).json({ msg: "Cannot complete a completed or cancelled appointment" });
    }

    // Update appointment status
    appointment.status = 'completed';
    await appointment.save();

    // Populate names for response
    await appointment.populate('patientId', 'name');
    await appointment.populate('doctorId', 'name');

    res.json({
      appointment: {
        ...appointment.toObject(),
        patientName: appointment.patientId?.name || 'Unknown Patient',
        doctorName: appointment.doctorId?.name || 'Unknown Doctor'
      }
    });
  } catch (e) {
    console.error('Complete appointment error:', e);
    res.status(500).json({ msg: "Server error" });
  }
});

// Admin: Assign waiting time to appointment
router.post("/:id/waiting-time", auth, roleCheck("admin"), async (req, res) => {
  try {
    const { waitingTime } = req.body;

    if (waitingTime < 0) {
      return res.status(400).json({ msg: "Waiting time cannot be negative" });
    }

    const updated = await Appointment.findByIdAndUpdate(
      req.params.id,
      { waitingTime: parseInt(waitingTime) || 0 },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ msg: "Appointment not found" });
    }

    res.json({ appointment: updated });
  } catch (e) {
    console.error('Waiting time update error:', e);
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;



