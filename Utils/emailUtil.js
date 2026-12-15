import nodemailer from 'nodemailer';

// Shared transporter factory
const createTransporter = () => {
  const user = (process.env.gmailuser || '').trim();
  const pass = (process.env.gmailpassword || '').trim();

  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    requireTLS: true,
    auth: { user, pass },
  });
};

// Minimal clean HTML template — less styling = less spam score
const buildMailOptions = (to, subject, plainCode, type) => {
  const appName = 'Doctor Appointment App';
  const fromUser = (process.env.gmailuser || '').trim();

  const text = `
${appName}
${'-'.repeat(30)}

${subject}

Your ${type} code is: ${plainCode}

This code is valid for 10 minutes.

If you did not request this, please ignore this email.
  `.trim();

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f4f4f4;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px 0;">
<tr><td align="center">
<table width="480" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden;">
<tr><td style="padding: 32px 24px 8px 24px; text-align: center;">
<h1 style="margin: 0; font-size: 20px; color: #1a1a1a; font-weight: 600;">${appName}</h1>
</td></tr>
<tr><td style="padding: 8px 24px 24px 24px; text-align: center;">
<p style="margin: 0 0 16px 0; font-size: 15px; color: #555555; line-height: 1.5;">Your ${type} code is:</p>
<div style="background-color: #f8f8f8; border: 1px solid #e0e0e0; border-radius: 6px; padding: 16px 24px; display: inline-block; letter-spacing: 8px; font-size: 28px; font-weight: bold; color: #09633D;">${plainCode}</div>
<p style="margin: 20px 0 0 0; font-size: 13px; color: #999999;">Valid for 10 minutes &middot; If you didn't request this, ignore this email.</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { from: fromUser, to, subject, text, html };
};

export const sendVerificationEmail = async (email, code) => {
  const transporter = createTransporter();
  const mailOptions = buildMailOptions(email, 'Verify Your Email', code, 'verification');
  await transporter.sendMail(mailOptions);
};

export const sendResetPasswordEmail = async (email, code) => {
  const transporter = createTransporter();
  const mailOptions = buildMailOptions(email, 'Password Reset Request', code, 'password reset');
  await transporter.sendMail(mailOptions);
};

export const sendTwoFactorCode = async (email, code) => {
  const transporter = createTransporter();
  const mailOptions = buildMailOptions(email, 'Admin Login Verification', code, '2FA');
  await transporter.sendMail(mailOptions);
};

// ─── Appointment Email Templates ────────────────────────────────────────────

const buildAppointmentHtml = (patientName, doctorName, doctorSpeciality, hospital, date, time, type, fee, isDoctorView) => {
  const recipientLabel = isDoctorView ? 'Doctor' : 'Patient';
  const otherName = isDoctorView ? patientName : `Dr. ${doctorName}`;
  const greeting = isDoctorView
    ? `Dear Dr. ${doctorName},`
    : `Dear ${patientName},`;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f4f4f4;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px 0;">
<tr><td align="center">
<table width="520" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden;">
<tr><td style="background-color: #10B981; padding: 24px; text-align: center;">
<h1 style="margin: 0; font-size: 22px; color: #ffffff; font-weight: 700;">Appointment ${isDoctorView ? 'Notification' : 'Confirmed'}</h1>
</td></tr>
<tr><td style="padding: 24px;">
<p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">${greeting}</p>
<p style="margin: 0 0 20px 0; font-size: 15px; color: #333333;">${isDoctorView ? 'A new appointment has been booked with you.' : 'Your appointment has been booked successfully.'}</p>
<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fdf9; border: 1px solid #d1e8db; border-radius: 8px;">
<tr><td style="padding: 16px;">
<table width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding: 6px 0; font-size: 13px; color: #666666; width: 90px;">${isDoctorView ? 'Patient' : 'Doctor'}</td><td style="padding: 6px 0; font-size: 14px; color: #1a1a1a; font-weight: 600;">${otherName}</td></tr>
${isDoctorView ? '' : `<tr><td style="padding: 6px 0; font-size: 13px; color: #666666; width: 90px;">Speciality</td><td style="padding: 6px 0; font-size: 14px; color: #1a1a1a;">${doctorSpeciality || ''}</td></tr>`}
${isDoctorView ? '' : `<tr><td style="padding: 6px 0; font-size: 13px; color: #666666;">Hospital</td><td style="padding: 6px 0; font-size: 14px; color: #1a1a1a;">${hospital || ''}</td></tr>`}
<tr><td style="padding: 6px 0; font-size: 13px; color: #666666;">Date</td><td style="padding: 6px 0; font-size: 14px; color: #1a1a1a; font-weight: 600;">${date}</td></tr>
<tr><td style="padding: 6px 0; font-size: 13px; color: #666666;">Time</td><td style="padding: 6px 0; font-size: 14px; color: #1a1a1a; font-weight: 600;">${time}</td></tr>
<tr><td style="padding: 6px 0; font-size: 13px; color: #666666;">Type</td><td style="padding: 6px 0; font-size: 14px; color: #1a1a1a;">${type}</td></tr>
<tr><td style="padding: 6px 0; font-size: 13px; color: #666666;">Fee</td><td style="padding: 6px 0; font-size: 14px; color: #1a1a1a; font-weight: 600;">${fee}</td></tr>
</table>
</td></tr>
</table>
<p style="margin: 20px 0 0 0; font-size: 13px; color: #999999;">Thank you for using Doctor Appointment App.</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
};

export const sendAppointmentConfirmationToPatient = async (email, patientName, doctorName, doctorSpeciality, hospital, date, time, type, fee) => {
  const transporter = createTransporter();
  const html = buildAppointmentHtml(patientName, doctorName, doctorSpeciality, hospital, date, time, type, fee, false);
  await transporter.sendMail({
    from: (process.env.gmailuser || '').trim(),
    to: email,
    subject: 'Appointment Confirmed - Doctor Appointment App',
    text: `Your appointment with Dr. ${doctorName} on ${date} at ${time} has been confirmed.`,
    html,
  });
};

export const sendAppointmentConfirmationToDoctor = async (email, doctorName, patientName, date, time, type, fee) => {
  const transporter = createTransporter();
  const html = buildAppointmentHtml(patientName, doctorName, '', '', date, time, type, fee, true);
  await transporter.sendMail({
    from: (process.env.gmailuser || '').trim(),
    to: email,
    subject: 'New Appointment Booked - Doctor Appointment App',
    text: `A new appointment with ${patientName} on ${date} at ${time} has been booked.`,
    html,
  });
};

export const sendAppointmentReminder = async (email, name, doctorName, date, time, type, isDoctorView) => {
  const transporter = createTransporter();
  const subject = isDoctorView
    ? 'Reminder: Upcoming Appointment - Doctor Appointment App'
    : 'Reminder: Your Appointment is Tomorrow - Doctor Appointment App';
  const greeting = isDoctorView ? `Dear Dr. ${doctorName},` : `Dear ${name},`;
  const message = isDoctorView
    ? `This is a reminder that you have an appointment with ${name} tomorrow.`
    : `This is a reminder that you have an appointment with Dr. ${doctorName} tomorrow.`;

  const html = buildAppointmentHtml(name, doctorName, '', '', date, time, type, '', isDoctorView);
  const text = `${greeting}\n\n${message}\n\nDate: ${date}\nTime: ${time}\nType: ${type}\n\nThank you for using Doctor Appointment App.`;

  await transporter.sendMail({
    from: (process.env.gmailuser || '').trim(),
    to: email,
    subject,
    text,
    html,
  });
};
