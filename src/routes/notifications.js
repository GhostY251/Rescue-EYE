const express = require('express')
const notificationsController = require('../controllers/notifications.controller')
const auth = require('../middleware/auth')
const validate = require('../middleware/validate')
const {
  sendNotificationSchema,
  fcmTokenSchema,
} = require('../validations/notifications.validation')

const router = express.Router()

router.post('/broadcast', auth('ADMIN'), validate(sendNotificationSchema), notificationsController.broadcast)
router.post('/user/:id', auth('ADMIN'), validate(sendNotificationSchema), notificationsController.sendToUser)
router.patch('/fcm', auth(), validate(fcmTokenSchema), notificationsController.registerFcmToken)

module.exports = router