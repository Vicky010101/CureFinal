const Appointment = require("../models/Appointment");
const User = require("../models/User");
const nodemailer = require("nodemailer");

exports.bookAppointment = async (req, res) => {
  try {
    const { patientId, doctorId, date, time, reason } = req.body;

    if (!patientId || !doctorId || !date || !time) {
      return res.status(400).json({ msg: "All fields are required" });
    }

    // Save appointment
    const appointment = new Appointment({ patientId, doctorId, date, time, reason });
    await appointment.save();

    // Fetch patient and doctor info
    const patient = await User.findById(patientId);
    const doctor = await User.findById(doctorId);

    // Send confirmation email
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: patient?.email || "",
      subject: "Appointment Confirmation",
      text: `Dear ${patient?.name},\n\nYour appointment with Dr. ${doctor?.name} is booked at ${time} on ${date}.\nEstimated waiting time will be provided at the hospital.\n\nThank you for using CureQueue!`,
    };

    await transporter.sendMail(mailOptions);

    res.status(201).json({ msg: "Appointment booked successfully", appointment });
  } catch (err) {
    console.error("Booking error:", err);
    res.status(500).json({ msg: "Server error", error: err.message });
  }
};
