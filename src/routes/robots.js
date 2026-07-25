const express = require('express')
const auth = require('../middleware/auth')
const prisma = require('../services/prisma')
const redis = require('../services/redis')

const router = express.Router()

// GET /robots — list all robots
// admin sees all, technician sees only assigned ones
router.get('/', auth(), async (req, res) => {
  try {
    let robots

    if (req.user.role === 'ADMIN') {
      robots = await prisma.robot.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          assignments: {
            include: {
              user: { select: { id: true, name: true, email: true } }
            }
          },
          activeOperator: { select: { id: true, name: true } }
        }
      })
    } else {
      // technician only sees their assigned active robots
      robots = await prisma.robot.findMany({
        where: {
          isActive: true,
          assignments: { some: { userId: req.user.id } }
        },
        include: {
          activeOperator: { select: { id: true, name: true } }
        }
      })
    }

    // enrich with Redis live state
    const enriched = await Promise.all(
      robots.map(async (robot) => {
        const state = await redis.get(`robot:${robot.id}:state`)
        return {
          ...robot,
          liveState: state ? JSON.parse(state) : null
        }
      })
    )

    res.json(enriched)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /robots/:id — single robot detail
router.get('/:id', auth(), async (req, res) => {
  try {
    const robot = await prisma.robot.findUnique({
      where: { id: req.params.id },
      include: {
        assignments: {
          include: {
            user: { select: { id: true, name: true, email: true } }
          }
        },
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
            technician: { select: { id: true, name: true } }
          }
        }
      }
    })

    if (!robot) return res.status(404).json({ error: 'Robot not found' })

    // technician can only see assigned robots
    if (req.user.role === 'TECHNICIAN') {
      const assigned = robot.assignments.some((a) => a.userId === req.user.id)
      if (!assigned) return res.status(403).json({ error: 'Not assigned to this robot' })
    }

    const state = await redis.get(`robot:${robot.id}:state`)
    res.json({ ...robot, liveState: state ? JSON.parse(state) : null })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// POST /robots — create robot (admin only)
router.post('/', auth('ADMIN'), async (req, res) => {
  const { name, mqttTopic } = req.body

  if (!name || !mqttTopic) {
    return res.status(400).json({ error: 'Name and mqttTopic required' })
  }

  try {
    const robot = await prisma.robot.create({
      data: { name, mqttTopic },
      select: {
        id: true, name: true, mqttTopic: true,
        status: true, isActive: true, createdAt: true
      }
    })

    res.status(201).json(robot)
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'MQTT topic already exists' })
    }
    res.status(500).json({ error: 'Internal server error' })
  }
})

// PATCH /robots/:id — update robot (admin only)
router.patch('/:id', auth('ADMIN'), async (req, res) => {
  const { name, mqttTopic, status } = req.body

  try {
    const data = {}
    if (name) data.name = name
    if (mqttTopic) data.mqttTopic = mqttTopic
    if (status) data.status = status

    const robot = await prisma.robot.update({
      where: { id: req.params.id },
      data,
      select: {
        id: true, name: true, mqttTopic: true,
        status: true, isActive: true, updatedAt: true
      }
    })

    res.json(robot)
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Robot not found' })
    if (err.code === 'P2002') return res.status(409).json({ error: 'MQTT topic already exists' })
    res.status(500).json({ error: 'Internal server error' })
  }
})

// DELETE /robots/:id — soft delete / decommission (admin only)
router.delete('/:id', auth('ADMIN'), async (req, res) => {
  try {
    const robot = await prisma.robot.findUnique({
      where: { id: req.params.id }
    })

    if (!robot) return res.status(404).json({ error: 'Robot not found' })

    // block decommission if robot has active operation
    if (robot.status === 'MISSION') {
      return res.status(409).json({
        error: 'Cannot decommission robot during active mission'
      })
    }

    const updated = await prisma.robot.update({
      where: { id: req.params.id },
      data: {
        isActive: false,
        decommissionedAt: new Date(),
        status: 'OFFLINE',
        activeOperatorId: null
      },
      select: { id: true, name: true, isActive: true, decommissionedAt: true }
    })

    // clean up Redis state
    await redis.del(`robot:${robot.id}:state`)

    res.json({ message: 'Robot decommissioned', robot: updated })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// POST /robots/:id/assign — assign tech to robot (admin only)
router.post('/:id/assign', auth('ADMIN'), async (req, res) => {
  const { userId } = req.body

  if (!userId) return res.status(400).json({ error: 'userId required' })

  try {
    // verify robot and user both exist and are active
    const [robot, user] = await Promise.all([
      prisma.robot.findUnique({ where: { id: req.params.id } }),
      prisma.user.findUnique({ where: { id: userId } })
    ])

    if (!robot || !robot.isActive) {
      return res.status(404).json({ error: 'Robot not found or decommissioned' })
    }
    if (!user || !user.isActive) {
      return res.status(404).json({ error: 'User not found or inactive' })
    }

    const assignment = await prisma.assignment.create({
      data: { userId, robotId: req.params.id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        robot: { select: { id: true, name: true } }
      }
    })

    res.status(201).json(assignment)
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'User already assigned to this robot' })
    }
    res.status(500).json({ error: 'Internal server error' })
  }
})

// DELETE /robots/:id/assign/:userId — unassign tech from robot (admin only)
router.delete('/:id/assign/:userId', auth('ADMIN'), async (req, res) => {
  try {
    await prisma.assignment.delete({
      where: {
        userId_robotId: {
          userId: req.params.userId,
          robotId: req.params.id
        }
      }
    })

    res.json({ message: 'Assignment removed' })
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Assignment not found' })
    }
    res.status(500).json({ error: 'Internal server error' })
  }
})

// PATCH /robots/:id/control — acquire or release control (technician)
router.patch('/:id/control', auth(), async (req, res) => {
  const { action } = req.body // "acquire" or "release"

  if (!action || !['acquire', 'release'].includes(action)) {
    return res.status(400).json({ error: 'Action must be acquire or release' })
  }

  try {
    const robot = await prisma.robot.findUnique({
      where: { id: req.params.id },
      include: {
        assignments: { where: { userId: req.user.id } }
      }
    })

    if (!robot || !robot.isActive) {
      return res.status(404).json({ error: 'Robot not found or decommissioned' })
    }

    if (robot.status === 'MAINTENANCE') {
      return res.status(409).json({ error: 'Robot is under maintenance' })
    }

    // verify technician is assigned to this robot
    if (req.user.role === 'TECHNICIAN' && robot.assignments.length === 0) {
      return res.status(403).json({ error: 'Not assigned to this robot' })
    }

    if (action === 'acquire') {
      // check if someone else already has control
      if (robot.activeOperatorId && robot.activeOperatorId !== req.user.id) {
        const operator = await prisma.user.findUnique({
          where: { id: robot.activeOperatorId },
          select: { name: true }
        })
        return res.status(409).json({
          error: 'Robot already controlled by someone else',
          operator: operator?.name
        })
      }

      const updated = await prisma.robot.update({
        where: { id: req.params.id },
        data: {
          activeOperatorId: req.user.id,
          status: 'MISSION'
        },
        select: { id: true, status: true, activeOperatorId: true }
      })

      // update Redis state
      const currentState = await redis.get(`robot:${req.params.id}:state`)
      const state = currentState ? JSON.parse(currentState) : {}
      await redis.set(
        `robot:${req.params.id}:state`,
        JSON.stringify({
          ...state,
          status: 'MISSION',
          activeOperatorId: req.user.id,
          controlSource: 'APP'
        }),
        'EX', 10
      )

      return res.json({ granted: true, robot: updated })
    }

    if (action === 'release') {
      // only current operator or admin can release
      if (
        req.user.role !== 'ADMIN' &&
        robot.activeOperatorId !== req.user.id
      ) {
        return res.status(403).json({ error: 'You do not have control of this robot' })
      }

      const updated = await prisma.robot.update({
        where: { id: req.params.id },
        data: {
          activeOperatorId: null,
          status: 'ONLINE'
        },
        select: { id: true, status: true, activeOperatorId: true }
      })

      // update Redis state
      const currentState = await redis.get(`robot:${req.params.id}:state`)
      const state = currentState ? JSON.parse(currentState) : {}
      await redis.set(
        `robot:${req.params.id}:state`,
        JSON.stringify({
          ...state,
          status: 'ONLINE',
          activeOperatorId: null,
          controlSource: null
        }),
        'EX', 10
      )

      return res.json({ released: true, robot: updated })
    }
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// GET /robots/:id/state — latest live state from Redis
router.get('/:id/state', auth(), async (req, res) => {
  try {
    const state = await redis.get(`robot:${req.params.id}:state`)

    if (!state) {
      return res.status(404).json({ error: 'No live state — robot may be offline' })
    }

    res.json(JSON.parse(state))
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  }
})

module.exports = router