import { loginUser } from '../services/auth.service.js';

export async function login(req, res, next) {
  try {
    const result = await loginUser({
      email: req.body.email,
      password: req.body.password
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: result
    });
  } catch (err) {
    return next(err);
  }
}
