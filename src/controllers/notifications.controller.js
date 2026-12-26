const notificationsService = require('../services/notifications.service')

const broadcast = async (req, res) => {
  const { title, body } = req.body

  try {
    const technicians = await notificationsService.getTechniciansWithTokens()

    if (technicians.length === 0) {
      return res.json({ message: 'No technicians with FCM tokens found', sent: 0 })
    }

    // TODO: replace with Firebase Admin SDK sendMulticast call
    console.log(`Would send to ${technicians.length} technicians:`, { title, body })

    res.json({
      message: 'Broadcast queued',
      sent: technicians.length,
      recipients: technicians.map((t) => t.name),
    })
  } catch (err) {
    console.error('Broadcast error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const sendToUser = async (req, res) => {
  const { title, body } = req.body

  try {
    const user = await notificationsService.getUserWithToken(req.params.id)

    if (!user) return res.status(404).json({ error: 'User not found' })
    if (!user.fcmToken) return res.status(400).json({ error: 'User has no FCM token registered' })

    // TODO: replace with Firebase Admin SDK send call
    console.log(`Would send to ${user.name}:`, { title, body, token: user.fcmToken })

    res.json({ message: 'Notification queued', recipient: user.name })
  } catch (err) {
    console.error('Send notification error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const registerFcmToken = async (req, res) => {
  const { fcmToken } = req.body

  try {
    await notificationsService.updateFcmToken(req.user.id, fcmToken)
    res.json({ message: 'FCM token updated' })
  } catch (err) {
    console.error('Register FCM token error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

module.exports = { broadcast, sendToUser, registerFcmToken }