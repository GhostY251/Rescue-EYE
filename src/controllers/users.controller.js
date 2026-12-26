const usersService = require('../services/users.service')

const list = async (req, res) => {
  try {
    const users = await usersService.listTechnicians()
    const enriched = await usersService.enrichWithOnlineStatus(users)
    res.json(enriched)
  } catch (err) {
    console.error('List users error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const getById = async (req, res) => {
  try {
    const user = await usersService.getTechnicianById(req.params.id)

    if (!user) return res.status(404).json({ error: 'User not found' })

    res.json(user)
  } catch (err) {
    console.error('Get user error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const update = async (req, res) => {
  try {
    const user = await usersService.updateUser(req.params.id, req.body)
    res.json(user)
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'User not found' })
    if (err.code === 'P2002') return res.status(409).json({ error: 'Email already exists' })
    console.error('Update user error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const deactivate = async (req, res) => {
  try {
    const hasActive = await usersService.hasActiveOperation(req.params.id)

    if (hasActive) {
      return res.status(409).json({
        error: 'Cannot deactivate technician with an active operation in progress',
      })
    }

    const user = await usersService.deactivateUser(req.params.id)
    res.json({ message: 'Technician deactivated', user })
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'User not found' })
    console.error('Deactivate user error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

module.exports = { list, getById, update, deactivate }