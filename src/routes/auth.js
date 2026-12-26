const express = require('express')
const authController = require('../controllers/auth.controller')
const auth = require('../middleware/auth')
const validate = require('../middleware/validate')
const { loginLimiter } = require('../middleware/rateLimiter')
const {
  loginSchema,
  registerSchema,
  changePasswordSchema,
} = require('../validations/auth.validation')

const router = express.Router()

router.post('/login', loginLimiter, validate(loginSchema), authController.login)
router.get('/me', auth(), authController.me)
router.post('/register', auth('ADMIN'), validate(registerSchema), authController.register)
router.post('/logout', auth(), authController.logout)
router.patch('/password', auth(), validate(changePasswordSchema), authController.changePassword)

module.exports = router