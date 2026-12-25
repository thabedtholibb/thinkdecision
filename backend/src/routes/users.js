const express = require('express');
const Joi = require('joi');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const authService = require('../services/authService');

const router = express.Router();

const completeProfileSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required(),
  institution: Joi.string().trim().min(1).max(160).required(),
  password: Joi.string().min(6).max(128).required(),
});

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.user.id);
  res.json({
    success: true,
    data: user,
  });
}));

router.patch('/me/profile', authenticate, validate(completeProfileSchema), asyncHandler(async (req, res) => {
  const user = await authService.completeProfile(req.user.id, req.validatedBody);
  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: user,
  });
}));

module.exports = router;
