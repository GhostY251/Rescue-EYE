const prisma = require('./prisma')
const redis = require('./redis')

const listAll = async () => {
  return prisma.robot.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      assignments: { include: { user: { select: { id: true, name: true, email: true } } } },
      activeOperator: { select: { id: true, name: true } },
    },
  })
}

const listForTechnician = async (userId) => {
  return prisma.robot.findMany({
    where: { isActive: true, assignments: { some: { userId } } },
    include: { activeOperator: { select: { id: true, name: true } } },
  })
}

const enrichWithLiveState = async (robots) => {
  return Promise.all(
    robots.map(async (robot) => {
      const state = await redis.get(`robot:${robot.id}:state`)
      return { ...robot, liveState: state ? JSON.parse(state) : null }
    })
  )
}

const getById = async (id) => {
  const robot = await prisma.robot.findUnique({
    where: { id },
    include: {
      assignments: { include: { user: { select: { id: true, name: true, email: true } } } },
      activeOperator: { select: { id: true, name: true } },
      operations: {
        orderBy: { startedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          startedAt: true,
          endedAt: true,
          totalBodiesDetected: true,
          totalStructuralAlerts: true,
          pumpActivations: true,
          technician: { select: { id: true, name: true } },
        },
      },
    },
  })

  if (!robot) return null

  const state = await redis.get(`robot:${id}:state`)
  return { ...robot, liveState: state ? JSON.parse(state) : null }
}

const isAssignedTo = (robot, userId) => {
  return robot.assignments.some((a) => a.userId === userId)
}

const create = async (data) => {
  return prisma.robot.create({
    data,
    select: { id: true, name: true, mqttTopic: true, status: true, isActive: true, createdAt: true },
  })
}

const update = async (id, data) => {
  return prisma.robot.update({
    where: { id },
    data,
    select: { id: true, name: true, mqttTopic: true, status: true, isActive: true, updatedAt: true },
  })
}

const decommission = async (id) => {
  const robot = await prisma.robot.update({
    where: { id },
    data: { isActive: false, decommissionedAt: new Date(), status: 'OFFLINE', activeOperatorId: null },
    select: { id: true, name: true, isActive: true, decommissionedAt: true },
  })

  await redis.del(`robot:${id}:state`)
  return robot
}

const assignTechnician = async (robotId, userId) => {
  return prisma.assignment.create({
    data: { userId, robotId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      robot: { select: { id: true, name: true } },
    },
  })
}

const unassignTechnician = async (robotId, userId) => {
  return prisma.assignment.delete({
    where: { userId_robotId: { userId, robotId } },
  })
}

const findActiveRobot = async (id) => {
  return prisma.robot.findUnique({ where: { id } })
}

const findRobotWithAssignment = async (id, userId) => {
  return prisma.robot.findUnique({
    where: { id },
    include: { assignments: { where: { userId } } },
  })
}

const acquireControl = async (robotId, userId) => {
  const updated = await prisma.robot.update({
    where: { id: robotId },
    data: { activeOperatorId: userId, status: 'MISSION' },
    select: { id: true, status: true, activeOperatorId: true },
  })

  await mergeRedisState(robotId, {
    status: 'MISSION',
    activeOperatorId: userId,
    controlSource: 'APP',
  })

  return updated
}

const releaseControl = async (robotId) => {
  const updated = await prisma.robot.update({
    where: { id: robotId },
    data: { activeOperatorId: null, status: 'ONLINE' },
    select: { id: true, status: true, activeOperatorId: true },
  })

  await mergeRedisState(robotId, {
    status: 'ONLINE',
    activeOperatorId: null,
    controlSource: null,
  })

  return updated
}

const mergeRedisState = async (robotId, patch) => {
  const current = await redis.get(`robot:${robotId}:state`)
  const state = current ? JSON.parse(current) : {}
  await redis.set(`robot:${robotId}:state`, JSON.stringify({ ...state, ...patch }), 'EX', 10)
}

const getLiveState = async (robotId) => {
  const state = await redis.get(`robot:${robotId}:state`)
  return state ? JSON.parse(state) : null
}

module.exports = {
  listAll,
  listForTechnician,
  enrichWithLiveState,
  getById,
  isAssignedTo,
  create,
  update,
  decommission,
  assignTechnician,
  unassignTechnician,
  findActiveRobot,
  findRobotWithAssignment,
  acquireControl,
  releaseControl,
  getLiveState,
}