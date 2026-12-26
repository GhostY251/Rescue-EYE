const prisma = require('./prisma')

const getTechniciansWithTokens = async () => {
  return prisma.user.findMany({
    where: { role: 'TECHNICIAN', isActive: true, fcmToken: { not: null } },
    select: { id: true, fcmToken: true, name: true },
  })
}

const getUserWithToken = async (id) => {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, fcmToken: true },
  })
}

const updateFcmToken = async (userId, fcmToken) => {
  return prisma.user.update({ where: { id: userId }, data: { fcmToken } })
}

module.exports = { getTechniciansWithTokens, getUserWithToken, updateFcmToken }