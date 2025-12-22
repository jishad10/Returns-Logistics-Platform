import User from './auth.model.js';
import jwt from 'jsonwebtoken';
import { refreshTokenSecrete, emailExpires } from '../../core/config/config.js';
import sendEmail from '../../lib/sendEmail.js';
import verificationCodeTemplate from '../../lib/emailTemplates.js';
import RoleType from '../../lib/types.js';
import { cloudinaryUpload } from '../../lib/cloudinaryUpload.js';

// USER Register
export const registerUserService = async ({ firstName, lastName, email, password, phone, pickupAddress }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) throw new Error('User already registered.');

  const newUser = new User({ firstName, lastName, email, password, phone, pickupAddress });
  const user = await newUser.save();

  const { _id, role, profileImage, drivingLicense } = user;
  return { _id, firstName, lastName, email, phone, pickupAddress, role, profileImage, drivingLicense };
};

// DRIVER Register
export const registerDriverService = async ({
  firstName,
  lastName,
  email,
  password,
  phone,
  location,
  drivingLicenseFile
}) => {
  // check existing user
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new Error('User already registered.');
  }

  // validate location
  if (
    !location ||
    typeof location.lat !== 'number' ||
    typeof location.lng !== 'number' ||
    !location.address
  ) {
    throw new Error('Driver location is required.');
  }

  // driving license required
  if (!drivingLicenseFile) {
    throw new Error('Driving license is required.');
  }

  // upload to cloudinary
  const uploadResult = await cloudinaryUpload(
    drivingLicenseFile.path,
    `driver-license-${Date.now()}`,
    'drivers/licenses'
  );

  if (!uploadResult?.secure_url) {
    throw new Error('Driving license upload failed.');
  }

  // format geo location
  const formattedLocation = {
    address: location.address,
    lat: location.lat,
    lng: location.lng,
    location: {
      type: 'Point',
      coordinates: [location.lng, location.lat]
    }
  };

  // create driver
  const newDriver = new User({
    firstName,
    lastName,
    email,
    password,
    phone,
    role: RoleType.DRIVER,
    driverRequestStatus: 'PENDING',
    location: formattedLocation,

    // store only URL (matches schema)
    drivingLicense: uploadResult.secure_url
  });

  const driver = await newDriver.save();

  return {
    _id: driver._id,
    firstName,
    lastName,
    email,
    phone,
    role: driver.role,
    driverRequestStatus: driver.driverRequestStatus,
    drivingLicense: driver.drivingLicense,
    location: driver.location
  };
};


export const loginUserService = async ({ email, password }) => {
  if (!email || !password) {
    throw new Error('Email and password are required');
  }

  const user = await User.findOne({ email }).select(
    '_id firstName lastName email role profileImage drivingLicense driverRequestStatus'
  );
  if (!user) {
    throw new Error('User not found');
  }

  // ✅ BLOCK DRIVER LOGIN UNTIL ADMIN APPROVAL
  if (
    user.role === RoleType.DRIVER &&
    user.driverRequestStatus !== 'APPROVED'
  ) {
    throw new Error('Driver not approved');
  }

  const isMatch = await user.comparePassword(user._id, password);
  if (!isMatch) {
    throw new Error('Invalid password');
  }

  const payload = { _id: user._id, role: user.role };

  const data = {
    user,
    accessToken: user.generateAccessToken(payload)
  };

  user.refreshToken = user.generateRefreshToken(payload);
  await user.save({ validateBeforeSave: false });

  return data;
};

// (rest of the file stays as in your current version)

export const refreshAccessTokenService = async (refreshToken) => {
  if (!refreshToken) throw new Error('No refresh token provided');

  const user = await User.findOne({ refreshToken });
  if (!user) throw new Error('Invalid refresh token');

  const decoded = jwt.verify(refreshToken, refreshTokenSecrete);

  if (!decoded || decoded._id !== user._id.toString()) throw new Error('Invalid refresh token');

  const payload = { _id: user._id, role: user.role };

  const accessToken = user.generateAccessToken(payload);
  const newRefreshToken = user.generateRefreshToken(payload);

  user.refreshToken = newRefreshToken;
  await user.save({ validateBeforeSave: false });

  return {
    accessToken,
    refreshToken: newRefreshToken,
  };
};

export const forgetPasswordService = async (email) => {
  if (!email) throw new Error('Email is required');

  const user = await User.findOne({ email });
  if (!user) throw new Error('Invalid email');

  const otp = Math.floor(100000 + Math.random() * 900000);
  const otpExpires = new Date(Date.now() + emailExpires);

  user.otp = otp;
  user.otpExpires = otpExpires;
  user.otpVerified = false;
  user.resetExpires = null;

  await user.save({ validateBeforeSave: false });

  await sendEmail({
    to: email,
    subject: 'Password Reset OTP',
    html: verificationCodeTemplate(otp),
  });

  return;
};

export const verifyCodeService = async ({ email, otp }) => {
  if (!email || !otp) throw new Error('Email and otp are required');

  const user = await User.findOne({ email });
  if (!user) throw new Error('Invalid email');

  if (!user.otp || !user.otpExpires) throw new Error('Otp not found');

  if (
    parseInt(user.otp, 10) !== parseInt(otp, 10) ||
    Date.now() > user.otpExpires.getTime()
  ) {
    throw new Error('Invalid or expired otp');
  }

  user.otp = null;
  user.otpExpires = null;
  user.otpVerified = true;
  user.resetExpires = new Date(Date.now() + 15 * 60 * 1000);

  await user.save({ validateBeforeSave: false });

  return;
};

export const resetPasswordService = async ({ email, newPassword }) => {
  if (!email || !newPassword) throw new Error('Email and new password are required');

  const user = await User.findOne({ email });
  if (!user) throw new Error('Invalid email');

  if (!user.otpVerified || !user.resetExpires) {
    throw new Error('otp not cleared');
  }

  if (Date.now() > user.resetExpires.getTime()) {
    throw new Error('Reset session expired');
  }

  user.password = newPassword;
  user.otpVerified = false;
  user.resetExpires = null;

  await user.save();

  return;
};

export const changePasswordService = async ({ userId, oldPassword, newPassword }) => {
  if (!userId || !oldPassword || !newPassword)
    throw new Error('User id, old password and new password are required');

  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');

  const isMatch = await user.comparePassword(userId, oldPassword);
  if (!isMatch) throw new Error('Invalid old password');

  user.password = newPassword;
  await user.save();

  return;
};
