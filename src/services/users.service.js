const bcrypt = require('bcrypt')
const prisma = require('./prisma')
const redis = require('./redis')

const listTechnicians = async () => {
  return prisma.user.findMany({
    where: { role: 'TECHNICIAN' },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      createdAt: true,
      assignments: {
        select: { robot: { select: { id: true, name: true, status: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  })
}

const enrichWithOnlineStatus = async (users) => {
  return Promise.all(
    users.map(async (user) => {
      const online = await redis.get(`user:${user.id}:online`)
      return {
        ...user,
        isOnline: !!online,
        robots: user.assignments.map((a) => a.robot),
      }
    })
  )
}

const getTechnicianById = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      createdAt: true,
      assignments: {
        select: { robot: { select: { id: true, name: true, status: true, isActive: true } } },
      },
      operations: {
        orderBy: { startedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          startedAt: true,
          endedAt: true,
          totalBodiesDetected: true,
          robot: { select: { id: true, name: true } },
        },
      },
    },
  })

  if (!user) return null

  const online = await redis.get(`user:${user.id}:online`)
  return { ...user, isOnline: !!online }
}

const updateUser = async (id, data) => {
  const updateData = {}
  if (data.name) updateData.name = data.name
  if (data.email) updateData.email = data.email
  if (data.password) updateData.password = await bcrypt.hash(data.password, 10)

  return prisma.user.update({
    where: { id },
    data: updateData,
    select: { id: true, email: true, name: true, role: true, isActive: true },
  })
}

const hasActiveOperation = async (userId) => {
  const op = await prisma.operation.findFirst({
    where: { technicianId: userId, endedAt: null },
  })
  return !!op
}

const deactivateUser = async (id) => {
  const user = await prisma.user.update({
    where: { id },
    data: { isActive: false },
    select: { id: true, email: true, name: true, isActive: true },
  })

  await redis.del(`user:${id}:online`)
  return user
}

module.exports = {
  listTechnicians,
  enrichWithOnlineStatus,
  getTechnicianById,
  updateUser,
  hasActiveOperation,
  deactivateUser,
}