const robotsService = require('../services/robots.service')
const prisma = require('../services/prisma')

const list = async (req, res) => {
  try {
    const robots =
      req.user.role === 'ADMIN'
        ? await robotsService.listAll()
        : await robotsService.listForTechnician(req.user.id)

    const enriched = await robotsService.enrichWithLiveState(robots)
    res.json(enriched)
  } catch (err) {
    console.error('List robots error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const getById = async (req, res) => {
  try {
    const robot = await robotsService.getById(req.params.id)

    if (!robot) return res.status(404).json({ error: 'Robot not found' })

    if (req.user.role === 'TECHNICIAN' && !robotsService.isAssignedTo(robot, req.user.id)) {
      return res.status(403).json({ error: 'Not assigned to this robot' })
    }

    res.json(robot)
  } catch (err) {
    console.error('Get robot error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const create = async (req, res) => {
  try {
    const robot = await robotsService.create(req.body)
    res.status(201).json(robot)
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'MQTT topic already exists' })
    console.error('Create robot error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const update = async (req, res) => {
  try {
    const robot = await robotsService.update(req.params.id, req.body)
    res.json(robot)
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Robot not found' })
    if (err.code === 'P2002') return res.status(409).json({ error: 'MQTT topic already exists' })
    console.error('Update robot error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const decommission = async (req, res) => {
  try {
    const robot = await robotsService.findActiveRobot(req.params.id)

    if (!robot) return res.status(404).json({ error: 'Robot not found' })

    if (robot.status === 'MISSION') {
      return res.status(409).json({ error: 'Cannot decommission robot during active mission' })
    }

    const updated = await robotsService.decommission(req.params.id)
    res.json({ message: 'Robot decommissioned', robot: updated })
  } catch (err) {
    console.error('Decommission robot error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const assign = async (req, res) => {
  const { userId } = req.body

  try {
    const [robot, user] = await Promise.all([
      robotsService.findActiveRobot(req.params.id),
      prisma.user.findUnique({ where: { id: userId } }),
    ])

    if (!robot || !robot.isActive) {
      return res.status(404).json({ error: 'Robot not found or decommissioned' })
    }
    if (!user || !user.isActive) {
      return res.status(404).json({ error: 'User not found or inactive' })
    }

    const assignment = await robotsService.assignTechnician(req.params.id, userId)
    res.status(201).json(assignment)
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'User already assigned to this robot' })
    console.error('Assign robot error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const unassign = async (req, res) => {
  try {
    await robotsService.unassignTechnician(req.params.id, req.params.userId)
    res.json({ message: 'Assignment removed' })
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Assignment not found' })
    console.error('Unassign robot error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const control = async (req, res) => {
  const { action } = req.body

  try {
    const robot =
      req.user.role === 'ADMIN'
        ? await robotsService.findActiveRobot(req.params.id)
        : await robotsService.findRobotWithAssignment(req.params.id, req.user.id)

    if (!robot || !robot.isActive) {
      return res.status(404).json({ error: 'Robot not found or decommissioned' })
    }

    if (robot.status === 'MAINTENANCE') {
      return res.status(409).json({ error: 'Robot is under maintenance' })
    }

    if (req.user.role === 'TECHNICIAN' && robot.assignments?.length === 0) {
      return res.status(403).json({ error: 'Not assigned to this robot' })
    }

    if (action === 'acquire') {
      if (robot.activeOperatorId && robot.activeOperatorId !== req.user.id) {
        const operator = await prisma.user.findUnique({
          where: { id: robot.activeOperatorId },
          select: { name: true },
        })
        return res.status(409).json({
          error: 'Robot already controlled by someone else',
          operator: operator?.name,
        })
      }

      const updated = await robotsService.acquireControl(req.params.id, req.user.id)
      return res.json({ granted: true, robot: updated })
    }

    if (action === 'release') {
      if (req.user.role !== 'ADMIN' && robot.activeOperatorId !== req.user.id) {
        return res.status(403).json({ error: 'You do not have control of this robot' })
      }

      const updated = await robotsService.releaseControl(req.params.id)
      return res.json({ released: true, robot: updated })
    }
  } catch (err) {
    console.error('Control robot error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const getState = async (req, res) => {
  try {
    const state = await robotsService.getLiveState(req.params.id)

    if (!state) return res.status(404).json({ error: 'No live state — robot may be offline' })

    res.json(state)
  } catch (err) {
    console.error('Get robot state error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

module.exports = { list, getById, create, update, decommission, assign, unassign, control, getState }