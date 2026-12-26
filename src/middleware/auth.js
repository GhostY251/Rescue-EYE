const jwt = require('jsonwebtoken')
const authService = require('../services/auth.service')

const auth = (requiredRole = null) => {
  return async (req, res, next) => {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' })
    }

    const token = authHeader.split(' ')[1]

    try {
      // check blacklist first — cheap Redis lookup before the
      // more expensive JWT verify, and it must happen regardless
      // of whether the token signature is still valid
      const revoked = await authService.isTokenRevoked(token)
      if (revoked) {
        return res.status(401).json({ error: 'Token has been revoked' })
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      req.user = decoded

      if (requiredRole && decoded.role !== requiredRole) {
        return res.status(403).json({ error: 'Insufficient permissions' })
      }

      next()
    } catch (err) {
      return res.status(401).json({ error: 'Invalid or expired token' })
    }
  }
}

module.exports = auth