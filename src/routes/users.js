const express = require('express')
const bcrypt = require('bcrypt')
const auth = require('../middleware/auth')
const prisma = require('../services/prisma')
const redis = require('../services/redis')

const router = express.Router()

// GET /users — list all technicians (admin only)
router.get('/', auth('ADMIN'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: 'TECHNICIAN' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
        assignments: {
          select: {
            robot: {
              select: { id: true, name: true, status: true }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    // enrich each user with online status from Redis
    const enriched = await Promise.all(
      users.map(async (user) => {
        const online = await redis.get(`user:${user.id}:online`)
        return {
          ...user,
          isOnline: !!online,
          robots: user.assignments.map((a) => a.robot)
        }
      })
    )

    res.json(enriched)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /users/:id — single technician detail
router.get('/:id', auth('ADMIN'), async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
        assignments: {
          select: {
            robot: {
              select: { id: true, name: true, status: true, isActive: true }
            }
          }
        },
        operations: {
          orderBy: { startedAt: 'desc' },
          take: 10,
          select: {
            id: true,
            startedAt: true,
            endedAt: true,
            totalBodiesDetected: true,
            robot: { select: { id: true, name: true } }
          }
        }
      }
    })

    if (!user) return res.status(404).json({ error: 'User not found' })

    const online = await redis.get(`user:${user.id}:online`)
    res.json({ ...user, isOnline: !!online })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// PATCH /users/:id — update technician (admin only)
router.patch('/:id', auth('ADMIN'), async (req, res) => {
  const { name, email, password } = req.body

  try {
    const data = {}
    if (name) data.name = name
    if (email) data.email = email
    if (password) data.password = await bcrypt.hash(password, 10)

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: { id: true, email: true, name: true, role: true, isActive: true }
    })

    res.json(user)
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'User not found' })
    if (err.code === 'P2002') return res.status(409).json({ error: 'Email already exists' })
    res.status(500).json({ error: 'Internal server error' })
  }
})

// DELETE /users/:id — soft delete technician (admin only)
router.delete('/:id', auth('ADMIN'), async (req, res) => {
  try {
    // check if tech has active operation running
    const activeOp = await prisma.operation.findFirst({
      where: { technicianId: req.params.id, endedAt: null }
    })

    if (activeOp) {
      return res.status(409).json({
        error: 'Cannot deactivate technician with an active operation in progress'
      })
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: false },
      select: { id: true, email: true, name: true, isActive: true }
    })

    // clear their online status from Redis
    await redis.del(`user:${user.id}:online`)

    res.json({ message: 'Technician deactivated', user })
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'User not found' })
    res.status(500).json({ error: 'Internal server error' })
  }
})

module.exports = router