import User from '../Models/userModel.js';
import { sendVerificationEmail, sendResetPasswordEmail, sendTwoFactorCode } from '../Utils/emailUtil.js';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { randomBytes } from 'crypto';

const googleClient = new OAuth2Client();

export const googleSignInConfig = (_req, res) => res.json({
  success: true,
  clientId: process.env.GOOGLE_SERVER_CLIENT_ID || null,
});

export const googleLogin = async (req, res) => {
  try {
    const { idToken } = req.body;
    const audience = process.env.GOOGLE_SERVER_CLIENT_ID;
    if (!audience) return res.status(503).json({ success: false, message: 'Google sign-in is not configured.' });
    if (!idToken) return res.status(400).json({ success: false, message: 'Google ID token is required.' });
    const ticket = await googleClient.verifyIdToken({ idToken, audience });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || !payload.email_verified) return res.status(401).json({ success: false, message: 'Google account email is not verified.' });

    let user = await User.findOne({ googleId: payload.sub });
    if (!user) {
      user = await User.findOne({ email: payload.email.toLowerCase() });
      if (user) return res.status(409).json({ success: false, message: 'An account with this email already exists. Sign in with its existing method.' });
      user = await User.create({
        name: payload.name || payload.email.split('@')[0], email: payload.email.toLowerCase(), phone: 'Not provided',
        password: randomBytes(32).toString('hex'), role: 'patient', avatar: payload.picture || '',
        isVerified: true, googleId: payload.sub, isGoogleLogin: true,
      });
    }
    const token = generateToken(user._id);
    res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, avatar: user.avatar } });
  } catch (error) {
    console.error('Google login error:', error.message);
    res.status(401).json({ success: false, message: 'Google sign-in could not be verified.' });
  }
};

// Helper to generate JWT Token
const generateToken = (id) => {
  const jwtSecret = (process.env.jwtkey || '').replace(/^["']|["']$/g, '');
  const jwtExpiry = (process.env.jwtexp || '1d').replace(/^["']|["']$/g, '');
  return jwt.sign({ id }, jwtSecret, { expiresIn: jwtExpiry });
};

// @desc    Register a new user (Patient or Doctor)
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res) => {
  const { name, email, phone, password, role, avatar, speciality, hospital, description } = req.body;

  try {
    // Basic fields validation
    if (!name || !email || !phone || !password || !role) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    if (role === 'doctor' && (!speciality || !hospital || !description)) {
      return res.status(400).json({ success: false, message: 'Doctors must provide speciality, hospital and description' });
    }

    if (role === 'doctor' && !avatar) {
      return res.status(400).json({ success: false, message: 'Doctors must upload a profile picture' });
    }

    // Check if user already exists with the same email and role
    const existingUser = await User.findOne({ email, role });

    if (existingUser) {
      if (existingUser.isVerified) {
        return res.status(400).json({ success: false, message: `A ${role} with this email is already registered and verified` });
      } else {
        // User exists but is NOT verified - delete the old unverified record to allow re-registration
        await User.findOneAndDelete({ email, role, isVerified: false });
      }
    }

    // Generate 6-digit verification code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const verificationCodeExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    // Create user
    const user = new User({
      name,
      email,
      phone,
      password,
      role,
      avatar: avatar || '',
      verificationCode,
      verificationCodeExpires,
      speciality: role === 'doctor' ? speciality : undefined,
      hospital: role === 'doctor' ? hospital : undefined,
      description: role === 'doctor' ? description : undefined,
    });

    await user.save();

    // Also log the code to server console (fallback if email fails)
    console.log(`📧 Verification code for ${email}: ${verificationCode} (expires in 10 min)`);

    // Send verification email
    try {
      await sendVerificationEmail(email, verificationCode);
      console.log(`✅ Verification email sent successfully to ${email}`);
    } catch (mailErr) {
      console.error('❌ Email sending failed:', mailErr.message);
      console.error('   Full error:', mailErr);
    }

    // Always return code in response for development (email may go to spam)
    res.status(201).json({
      success: true,
      message: `Registration successful! A 6-digit verification code has been sent to your email.`,
      verificationCode, // always send code so frontend can show if needed
      email,
    });
  } catch (err) {
    console.error('Registration Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Verify 6-digit code for registration
// @route   POST /api/auth/verify-email
// @access  Public
export const verifyEmail = async (req, res) => {
  const { email, code } = req.body;

  try {
    if (!email || !code) {
      return res.status(400).json({ success: false, message: 'Please provide email and verification code' });
    }

    // Find unverified user by email and matching verification code
    let user = await User.findOne({ email, verificationCode: code, isVerified: false });

    if (!user) {
      // Check if there is any unverified user at all with this email
      const anyUnverified = await User.findOne({ email, isVerified: false });
      if (anyUnverified) {
        return res.status(400).json({ success: false, message: 'Invalid verification code' });
      }

      // Check if there is a verified user with this email
      const verifiedUser = await User.findOne({ email, isVerified: true });
      if (verifiedUser) {
        return res.status(400).json({ success: false, message: 'Email is already verified' });
      }

      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check if the code has expired
    if (user.verificationCodeExpires < Date.now()) {
      return res.status(400).json({ success: false, message: 'Verification code has expired. Please register again.' });
    }

    // Update user verification status
    user.isVerified = true;
    user.verificationCode = null;
    user.verificationCodeExpires = null;
    await user.save();

    let msg = 'Email verified successfully! You can now log in.';
    if (user.role === 'doctor') {
      msg = 'Email verified! Your account is under review. You will be able to log in once admin verifies your account (usually within 2 days).';
    }

    res.status(200).json({
      success: true,
      message: msg,
    });
  } catch (err) {
    console.error('Verification Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Login user (Patient or Doctor)
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res) => {
  const { email, password, role } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    // Find user by email and role (if role is provided)
    let user = null;
    if (role) {
      user = await User.findOne({ email, role });
    } else {
      user = await User.findOne({ email });
    }

    if (!user) {
      // Check if the email exists under any role
      const anyUserWithEmail = await User.findOne({ email });
      if (!anyUserWithEmail) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }
      
      // If it exists with a different role, notify the user
      return res.status(401).json({ 
        success: false, 
        message: `Account is registered as a ${anyUserWithEmail.role}. Please select the correct role above.` 
      });
    }

    // Verify if email is verified
    if (!user.isVerified) {
      return res.status(401).json({ success: false, message: 'Email is not verified. Please check your email for the code.' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // ─── Doctor verification check ─────────────────────────────────────────
    if (user.role === 'doctor' && user.verificationStatus !== 'verified') {
      let msg = 'Your account is under review. You will be able to log in once admin verifies your account (usually within 2 days).';
      if (user.verificationStatus === 'rejected') {
        msg = 'Your account has been rejected. Please contact admin for more information.';
      }
      return res.status(403).json({ success: false, message: msg });
    }

    // ─── Admin 2-Factor Authentication ──────────────────────────────────────
    if (user.role === 'admin') {
      // Generate 6-digit 2FA code
      const twoFactorCode = Math.floor(100000 + Math.random() * 900000).toString();
      const twoFactorCodeExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

      user.twoFactorCode = twoFactorCode;
      user.twoFactorCodeExpires = twoFactorCodeExpires;
      await user.save();

      try {
        await sendTwoFactorCode(user.email, twoFactorCode);
      } catch (emailError) {
        console.error('2FA email sending failed:', emailError.message);
        user.twoFactorCode = null;
        user.twoFactorCodeExpires = null;
        await user.save();
        return res.status(503).json({
          success: false,
          message: 'Could not send the verification email. Check the mail server configuration and try again.',
        });
      }
      return res.status(200).json({
        success: true,
        requires2FA: true,
        email: user.email,
        message: 'A 2FA verification code has been sent to your email.',
      });
    }

    // Generate JWT token
    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        speciality: user.speciality,
        hospital: user.hospital,
        description: user.description,
        verificationStatus: user.verificationStatus,
      },
    });
  } catch (err) {
    console.error('Login Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Request password reset code
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide an email address' });
    }

    const users = await User.find({ email });

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'No account found with this email' });
    }

    // Check if at least one user is verified
    const hasVerifiedUser = users.some(u => u.isVerified);
    if (!hasVerifiedUser) {
      return res.status(400).json({ success: false, message: 'Email address is not verified' });
    }

    // Generate 6-digit reset code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    // Save reset code to all verified users with this email
    for (const u of users) {
      if (u.isVerified) {
        u.resetPasswordCode = resetCode;
        u.resetPasswordExpires = resetExpires;
        await u.save();
      }
    }

    // Send email
    try {
      await sendResetPasswordEmail(email, resetCode);
    } catch (mailErr) {
      console.error('Password reset email sending failed:', mailErr.message);
      return res.status(500).json({ success: false, message: 'Failed to send password reset email. Please try again.' });
    }

    res.status(200).json({
      success: true,
      message: 'A 6-digit password reset code has been sent to your email.',
    });
  } catch (err) {
    console.error('ForgotPassword Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Reset password using 6-digit code
// @route   POST /api/auth/reset-password
// @access  Public
export const resetPassword = async (req, res) => {
  const { email, code, password } = req.body;

  try {
    if (!email || !code || !password) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const users = await User.find({ email });

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check if we can find a user with the matching code and not expired
    const usersToReset = users.filter(u => u.resetPasswordCode === code && u.resetPasswordExpires >= Date.now());

    if (usersToReset.length === 0) {
      // Check if the code matches but expired
      const expiredUser = users.find(u => u.resetPasswordCode === code);
      if (expiredUser) {
        return res.status(400).json({ success: false, message: 'Reset code has expired. Please request a new one.' });
      }
      return res.status(400).json({ success: false, message: 'Invalid reset code' });
    }

    // Set new password for all matching users (password is hashed automatically in pre-save hook)
    for (const u of usersToReset) {
      u.password = password;
      u.resetPasswordCode = null;
      u.resetPasswordExpires = null;
      await u.save();
    }

    res.status(200).json({
      success: true,
      message: 'Password reset successful! You can now log in with your new password.',
    });
  } catch (err) {
    console.error('ResetPassword Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Verify 2FA code for admin login
// @route   POST /api/auth/verify-2fa
// @access  Public
export const verifyTwoFactor = async (req, res) => {
  const { email, code } = req.body;

  try {
    if (!email || !code) {
      return res.status(400).json({ success: false, message: 'Please provide email and 2FA code' });
    }

    // Find admin user by email
    const user = await User.findOne({ email, role: 'admin' });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Admin user not found' });
    }

    // Check if 2FA code matches
    if (user.twoFactorCode !== code) {
      return res.status(400).json({ success: false, message: 'Invalid 2FA code' });
    }

    // Check if code has expired
    if (user.twoFactorCodeExpires < Date.now()) {
      return res.status(400).json({ success: false, message: '2FA code has expired. Please login again.' });
    }

    // Clear 2FA code (one-time use)
    user.twoFactorCode = null;
    user.twoFactorCodeExpires = null;
    await user.save();

    // Generate JWT token
    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        speciality: user.speciality,
        hospital: user.hospital,
        description: user.description,
      },
    });
  } catch (err) {
    console.error('VerifyTwoFactor Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Update logged-in user's profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res) => {
  try {
    const { name, phone, avatar } = req.body;

    // Explicitly block email change (since it is used as unique key / verification)
    if (req.body.email) {
      return res.status(400).json({ success: false, message: 'Email cannot be changed.' });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (avatar !== undefined) user.avatar = avatar.trim();

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
      },
    });
  } catch (err) {
    console.error('UpdateProfile Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Test email sending (for debugging)
// @route   POST /api/auth/test-email
// @access  Public
export const testEmail = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ success: false, message: 'Please provide an email address' });
  }

  const testCode = Math.floor(100000 + Math.random() * 900000).toString();
  console.log(`📧 TEST EMAIL - Verification code for ${email}: ${testCode}`);

  try {
    await sendVerificationEmail(email, testCode);
    console.log(`✅ Test email sent successfully to ${email}`);
    res.status(200).json({
      success: true,
      message: `Test email sent to ${email}. Check your inbox (and spam folder). Code in server console: ${testCode}`,
    });
  } catch (err) {
    console.error('❌ Test email failed:', err.message);
    res.status(500).json({
      success: false,
      message: `Test email failed: ${err.message}`,
    });
  }
};

// @desc    Resend verification code (without re-registering)
// @route   POST /api/auth/resend-verification
// @access  Public
export const resendVerification = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ success: false, message: 'Please provide your email address' });
  }

  try {
    const user = await User.findOne({ email, isVerified: false });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No unverified account found with this email. Please register first.' });
    }

    // Generate new 6-digit code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.verificationCode = verificationCode;
    user.verificationCodeExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    await user.save();

    console.log(`📧 Resent verification code for ${email}: ${verificationCode}`);

    try {
      await sendVerificationEmail(email, verificationCode);
      console.log(`✅ Verification email resent successfully to ${email}`);
      res.status(200).json({
        success: true,
        message: 'A new verification code has been sent to your email.',
      });
    } catch (mailErr) {
      console.error('❌ Resend email failed:', mailErr.message);
      console.error('   Full error:', mailErr);
      res.status(200).json({
        success: true,
        message: `Your verification code is: ${verificationCode}`,
        verificationCode,
        email,
      });
    }
  } catch (err) {
    console.error('ResendVerification Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
