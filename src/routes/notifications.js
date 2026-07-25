const express = require('express')
const auth = require('../middleware/auth')
const prisma = require('../services/prisma')

const router = express.Router()

// POST /notifications/broadcast — send to all active technicians
router.post('/broadcast', auth('ADMIN'), async (req, res) => {
  const { title, body } = req.body

  if (!title || !body) {
    return res.status(400).json({ error: 'Title and body required' })
  }

  try {
    const technicians = await prisma.user.findMany({
      where: { role: 'TECHNICIAN', isActive: true, fcmToken: { not: null } },
      select: { id: true, fcmToken: true, name: true }
    })

    if (technicians.length === 0) {
      return res.json({ message: 'No technicians with FCM tokens found', sent: 0 })
    }

    // TODO: replace with Firebase Admin SDK sendMulticast call
    // For now returns the list that would be notified
    console.log(`Would send to ${technicians.length} technicians:`, { title, body })

    res.json({
      message: 'Broadcast queued',
      sent: technicians.length,
      recipients: technicians.map((t) => t.name)
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// POST /notifications/user/:id — send to specific technician
router.post('/user/:id', auth('ADMIN'), async (req, res) => {
  const { title, body } = req.body

  if (!title || !body) {
    return res.status(400).json({ error: 'Title and body required' })
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { id: true, name: true, fcmToken: true }
    })

    if (!user) return res.status(404).json({ error: 'User not found' })

    if (!user.fcmToken) {
      return res.status(400).json({ error: 'User has no FCM token registered' })
    }

    // TODO: replace with Firebase Admin SDK send call
    console.log(`Would send to ${user.name}:`, { title, body, token: user.fcmToken })

    res.json({ message: 'Notification queued', recipient: user.name })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// PATCH /users/fcm — technician registers their FCM token on login
router.patch('/fcm', auth(), async (req, res) => {
  const { fcmToken } = req.body

  if (!fcmToken) return res.status(400).json({ error: 'fcmToken required' })

  try {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { fcmToken }
    })

    res.json({ message: 'FCM token updated' })
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' })
  }
})

module.exports = router