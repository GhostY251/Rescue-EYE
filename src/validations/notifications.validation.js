const { z } = require('zod')

const sendNotificationSchema = z.object({
  title: z.string().trim().min(1).max(100),
  body: z.string().trim().min(1).max(500),
})

const fcmTokenSchema = z.object({
  fcmToken: z.string().trim().min(10),
})

module.exports = { sendNotificationSchema, fcmTokenSchema }