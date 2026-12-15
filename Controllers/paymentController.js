import Appointment from '../Models/appointmentModel.js';
import { getStripe, getStripeCurrency } from '../Config/stripe.js';
import { sendAppointmentConfirmationToDoctor, sendAppointmentConfirmationToPatient } from '../Utils/emailUtil.js';

async function confirmAppointmentPaid(appointmentId) {
  const appointment = await Appointment.findOneAndUpdate(
    { _id: appointmentId, paymentStatus: { $ne: 'Paid' } },
    { $set: { paymentStatus: 'Paid', status: 'Upcoming' } },
    { new: true },
  ).populate('patient', 'name email').populate('doctor', 'name email speciality hospital');
  if (!appointment) return;
  try {
    await sendAppointmentConfirmationToPatient(appointment.patient.email, appointment.patient.name, appointment.doctor.name, appointment.doctor.speciality, appointment.doctor.hospital, appointment.date, appointment.time, appointment.type, appointment.fee);
    if (appointment.doctor.email) await sendAppointmentConfirmationToDoctor(appointment.doctor.email, appointment.doctor.name, appointment.patient.name, appointment.date, appointment.time, appointment.type, appointment.fee);
  } catch (error) {
    console.error('Appointment confirmation email failed:', error.message);
  }
}

export const paymentConfig = (_req, res) => res.json({
  success: true,
  enabled: Boolean(getStripe() && process.env.STRIPE_PUBLISHABLE_KEY),
  publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || null,
  currency: getStripeCurrency(),
});

export const createPaymentIntent = async (req, res) => {
  try {
    const stripe = getStripe();
    const stripeCurrency = getStripeCurrency();
    if (!stripe) return res.status(503).json({ success: false, message: 'Card payments are not configured.' });
    const { appointmentId } = req.body;
    const appointment = await Appointment.findOne({ _id: appointmentId, patient: req.user._id }).populate('doctor', 'name');
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (appointment.paymentStatus === 'Paid') return res.status(409).json({ success: false, message: 'Appointment is already paid.' });
    const amount = Number(String(appointment.fee).replace(/[^\d.]/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid appointment amount.' });

    const idempotencyKey = `appointment_${appointment.id}_payment_v1`;
    const intent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), currency: stripeCurrency,
      automatic_payment_methods: { enabled: true },
      metadata: { appointmentId: appointment.id, patientId: req.user.id },
    }, { idempotencyKey });
    appointment.paymentIntentId = intent.id;
    appointment.paymentIdempotencyKey = idempotencyKey;
    await appointment.save();
    res.json({ success: true, clientSecret: intent.client_secret, publishableKey: process.env.STRIPE_PUBLISHABLE_KEY, appointmentId: appointment.id });
  } catch (error) {
    console.error('Create payment intent error:', error.message);
    res.status(500).json({ success: false, message: 'Could not start payment.' });
  }
};

export const createCheckoutSession = async (req, res) => {
  try {
    const stripe = getStripe();
    const stripeCurrency = getStripeCurrency();
    if (!stripe || !process.env.PAYMENT_RETURN_URL) return res.status(503).json({ success: false, message: 'Hosted payments are not configured.' });
    const appointment = await Appointment.findOne({ _id: req.body.appointmentId, patient: req.user._id });
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (appointment.paymentStatus === 'Paid') return res.status(409).json({ success: false, message: 'Appointment is already paid.' });
    if (appointment.checkoutSessionId) {
      const previousSession = await stripe.checkout.sessions.retrieve(appointment.checkoutSessionId);
      if (previousSession.status === 'open') return res.json({ success: true, url: previousSession.url, sessionId: previousSession.id });
      if (previousSession.status === 'complete' && previousSession.payment_status === 'paid') {
        await confirmAppointmentPaid(appointment.id);
        return res.status(409).json({ success: false, message: 'Appointment is already paid.' });
      }
    }
    const amount = Math.round(Number(String(appointment.fee).replace(/[^\d.]/g, '')) * 100);
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid appointment amount.' });
    const returnUrl = process.env.PAYMENT_RETURN_URL.replace(/\/$/, '');
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', payment_method_types: ['card'],
      line_items: [{ quantity: 1, price_data: { currency: stripeCurrency, unit_amount: amount, product_data: { name: 'MediCare appointment' } } }],
      metadata: { appointmentId: appointment.id, patientId: req.user.id },
      payment_intent_data: { metadata: { appointmentId: appointment.id, patientId: req.user.id } },
      success_url: `${returnUrl}/payment-checkout?appointmentId=${appointment.id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${returnUrl}/payment-checkout?appointmentId=${appointment.id}&cancelled=1`,
    }, { idempotencyKey: `appointment_${appointment.id}_checkout_v${appointment.checkoutAttempt + 1}` });
    appointment.checkoutSessionId = session.id;
    appointment.checkoutAttempt += 1;
    await appointment.save();
    res.json({ success: true, url: session.url, sessionId: session.id });
  } catch (error) {
    console.error('Create checkout session error:', error.message);
    res.status(500).json({ success: false, message: 'Could not start hosted payment.' });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const stripe = getStripe();
    const stripeCurrency = getStripeCurrency();
    if (!stripe) return res.status(503).json({ success: false, message: 'Card payments are not configured.' });
    const appointment = await Appointment.findOne({ _id: req.body.appointmentId, patient: req.user._id });
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (req.body.sessionId && appointment.checkoutSessionId === req.body.sessionId) {
      const session = await stripe.checkout.sessions.retrieve(appointment.checkoutSessionId);
      if (session.metadata?.appointmentId === appointment.id && session.metadata?.patientId === req.user.id && session.currency === stripeCurrency && session.payment_status === 'paid') {
        await confirmAppointmentPaid(appointment.id);
        appointment.paymentStatus = 'Paid'; appointment.status = 'Upcoming';
      }
      return res.json({ success: true, paymentStatus: appointment.paymentStatus, status: session.payment_status });
    }
    if (!appointment.paymentIntentId) return res.status(404).json({ success: false, message: 'Payment not found.' });
    const intent = await stripe.paymentIntents.retrieve(appointment.paymentIntentId);
    const expectedAmount = Math.round(Number(String(appointment.fee).replace(/[^\d.]/g, '')) * 100);
    if (intent.status === 'succeeded' && intent.metadata.appointmentId === appointment.id && intent.metadata.patientId === req.user.id && intent.currency === stripeCurrency && intent.amount === expectedAmount) {
      await confirmAppointmentPaid(appointment.id);
      appointment.paymentStatus = 'Paid';
      appointment.status = 'Upcoming';
    }
    res.json({ success: true, paymentStatus: appointment.paymentStatus, status: intent.status });
  } catch (error) {
    console.error('Verify payment error:', error.message);
    res.status(500).json({ success: false, message: 'Could not verify payment.' });
  }
};

export const stripeWebhook = async (req, res) => {
  const stripe = getStripe();
  const stripeCurrency = getStripeCurrency();
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).send('Webhook is not configured.');
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) { return res.status(400).send(`Webhook Error: ${error.message}`); }
  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object;
    const appointment = await Appointment.findOne({ _id: intent.metadata.appointmentId, paymentIntentId: intent.id });
    if (appointment && intent.metadata.patientId === appointment.patient.toString() && intent.currency === stripeCurrency && Math.round(Number(String(appointment.fee).replace(/[^\d.]/g, '')) * 100) === intent.amount) {
      await confirmAppointmentPaid(appointment.id);
    }
  }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object;
    if (session.payment_status === 'paid') {
      const appointment = await Appointment.findOne({ _id: session.metadata?.appointmentId, checkoutSessionId: session.id });
      if (appointment && session.metadata?.patientId === appointment.patient.toString() && session.currency === stripeCurrency && session.amount_total === Math.round(Number(String(appointment.fee).replace(/[^\d.]/g, '')) * 100)) {
        await confirmAppointmentPaid(appointment.id);
      }
    }
  }
  res.json({ received: true });
};
