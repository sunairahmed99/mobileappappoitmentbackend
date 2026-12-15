import Appointment from './Models/appointmentModel.js';
import User from './Models/userModel.js';
import { sendAppointmentReminder } from './Utils/emailUtil.js';

// Track which reminders have been sent to avoid duplicates
const sentReminders = new Set();

// Parse date like "20 July 2026" and time like "07:45 PM" into a Date object
function parseAppointmentDateTime(dateStr, timeStr) {
  const monthMap = {
    january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
    july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  };

  try {
    const dateParts = dateStr.trim().split(' ');
    if (dateParts.length < 3) return null;
    const day = parseInt(dateParts[0], 10);
    const month = monthMap[dateParts[1]?.toLowerCase()];
    const year = parseInt(dateParts[2], 10);
    if (isNaN(day) || month === undefined || isNaN(year)) return null;

    const timeMatch = timeStr.trim().match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!timeMatch) return null;
    let hours = parseInt(timeMatch[1], 10);
    const minutes = parseInt(timeMatch[2], 10);
    const meridian = timeMatch[3].toUpperCase();
    if (meridian === 'PM' && hours !== 12) hours += 12;
    if (meridian === 'AM' && hours === 12) hours = 0;

    return new Date(year, month, day, hours, minutes, 0);
  } catch {
    return null;
  }
}

export function startReminderScheduler() {
  console.log('⏰ Reminder scheduler started (checks every 30 minutes)');

  // Run every 30 minutes
  setInterval(async () => {
    try {
      const now = new Date();
      const appointments = await Appointment.find({ status: 'Upcoming' })
        .populate('patient', 'name email')
        .populate('doctor', 'name email');

      for (const appt of appointments) {
        const apptDate = parseAppointmentDateTime(appt.date, appt.time);
        if (!apptDate) continue;

        const diffMs = apptDate.getTime() - now.getTime();
        const diffHours = diffMs / (1000 * 60 * 60);

        // Send reminders at: 24 hours, 12 hours, and 3 hours before
        const reminderTimings = [24, 12, 3];

        for (const hoursBefore of reminderTimings) {
          const key = `${appt._id}_${hoursBefore}h`;
          if (sentReminders.has(key)) continue;

          // Send when within 30 minutes of the reminder time
          if (diffHours <= hoursBefore + 0.5 && diffHours >= hoursBefore - 0.5) {
            const patientName = appt.patient?.name || 'Patient';
            const doctorName = appt.doctor?.name || 'Doctor';

            // Send to patient
            if (appt.patient?.email) {
              try {
                await sendAppointmentReminder(
                  appt.patient.email,
                  patientName,
                  doctorName,
                  appt.date,
                  appt.time,
                  appt.type,
                  false
                );
                console.log(`📧 Reminder sent to patient ${appt.patient.email} (${hoursBefore}h before)`);
              } catch (e) {
                console.error(`Failed to send reminder to patient:`, e.message);
              }
            }

            // Send to doctor
            if (appt.doctor?.email) {
              try {
                await sendAppointmentReminder(
                  appt.doctor.email,
                  patientName,
                  doctorName,
                  appt.date,
                  appt.time,
                  appt.type,
                  true
                );
                console.log(`📧 Reminder sent to doctor ${appt.doctor.email} (${hoursBefore}h before)`);
              } catch (e) {
                console.error(`Failed to send reminder to doctor:`, e.message);
              }
            }

            sentReminders.add(key);
          }
        }
      }
    } catch (err) {
      console.error('Reminder scheduler error:', err.message);
    }
  }, 30 * 60 * 1000); // 30 minutes
}
