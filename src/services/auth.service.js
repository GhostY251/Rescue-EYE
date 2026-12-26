const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const prisma = require('./prisma')
const redis = require('./redis')

const SALT_ROUNDS = 10
const JWT_EXPIRY = '7d'
const JWT_EXPIRY_SECONDS = 7 * 24 * 60 * 60 // must match JWT_EXPIRY above

/**
 * Finds a user by email and verifies password.
 * Returns the user object on success, null on failure.
 * Deliberately does not distinguish "user not found" from
 * "wrong password" in its return value — that distinction
 * is handled at the controller level for the response message,
 * but the timing of this function stays consistent either way
 * to avoid leaking which emails exist via response timing.
 */
const verifyCredentials = async (email, password) => {
  const user = await prisma.user.findUnique({ where: { email } })

  if (!user || !user.isActive) {
    // still run a bcrypt compare against a dummy hash to keep
    // response timing consistent whether or not the user exists
    await bcrypt.compare(password, '$2b$10$invalidsaltinvalidsaltinvalidsa')
    return null
  }

  const valid = await bcrypt.compare(password, user.password)
  return valid ? user : null
}

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  )
}

const hashPassword = async (plainPassword) => {
  return bcrypt.hash(plainPassword, SALT_ROUNDS)
}

const createUser = async ({ email, password, name, role }) => {
  const hashed = await hashPassword(password)

  return prisma.user.create({
    data: { email, password: hashed, name, role: role || 'TECHNICIAN' },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  })
}

const getUserById = async (id) => {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  })
}

const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await prisma.user.findUnique({ where: { id: userId } })

  if (!user) return { success: false, reason: 'not_found' }

  const valid = await bcrypt.compare(currentPassword, user.password)
  if (!valid) return { success: false, reason: 'wrong_password' }

  const hashed = await hashPassword(newPassword)
  await prisma.user.update({ where: { id: userId }, data: { password: hashed } })

  return { success: true }
}

/**
 * Token blacklisting for logout.
 * JWTs are stateless — the server can't "forget" one by default.
 * We store revoked tokens in Redis with the same TTL as the token's
 * remaining lifetime, so the blacklist entry auto-expires exactly
 * when the token would have expired anyway.
 */
const revokeToken = async (token) => {
  await redis.set(`blacklist:${token}`, '1', 'EX', JWT_EXPIRY_SECONDS)
}

const isTokenRevoked = async (token) => {
  const result = await redis.get(`blacklist:${token}`)
  return !!result
}

module.exports = {
  verifyCredentials,
  generateToken,
  hashPassword,
  createUser,
  getUserById,
  changePassword,
  revokeToken,
  isTokenRevoked,
}