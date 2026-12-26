const { z } = require('zod')

const createRobotSchema = z.object({
  name: z.string().trim().min(2).max(100),
  mqttTopic: z.string().trim().min(3).max(200),
})

const updateRobotSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  mqttTopic: z.string().trim().min(3).max(200).optional(),
  status: z.enum(['ONLINE', 'OFFLINE', 'MISSION', 'MAINTENANCE']).optional(),
})

const assignSchema = z.object({
  userId: z.string().uuid('userId must be a valid UUID'),
})

const controlSchema = z.object({
  action: z.enum(['acquire', 'release'], { message: 'Action must be acquire or release' }),
})

module.exports = { createRobotSchema, updateRobotSchema, assignSchema, controlSchema }