const rateLimit = require('express-rate-limit')

// strict limiter for login — prevents brute-force password guessing
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per IP per window
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // only counts failed attempts
})

// general limiter for the rest of the API — prevents abuse/scraping
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300, // generous — protects against automated abuse, not normal use
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
})

module.exports = { loginLimiter, generalLimiter }