const authService = require('../services/auth.service')

const login = async (req, res) => {
  const { email, password } = req.body

  try {
    const user = await authService.verifyCredentials(email, password)

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    const token = authService.generateToken(user)

    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    })
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const me = async (req, res) => {
  try {
    const user = await authService.getUserById(req.user.id)

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    res.json(user)
  } catch (err) {
    console.error('Get current user error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const register = async (req, res) => {
  const { email, password, name, role } = req.body

  try {
    const user = await authService.createUser({ email, password, name, role })
    res.status(201).json(user)
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Email already exists' })
    }
    console.error('Register error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const logout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization
    const token = authHeader.split(' ')[1]

    await authService.revokeToken(token)

    res.json({ message: 'Logged out successfully' })
  } catch (err) {
    console.error('Logout error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body

  try {
    const result = await authService.changePassword(req.user.id, currentPassword, newPassword)

    if (!result.success) {
      if (result.reason === 'wrong_password') {
        return res.status(401).json({ error: 'Current password is incorrect' })
      }
      return res.status(404).json({ error: 'User not found' })
    }

    res.json({ message: 'Password changed successfully' })
  } catch (err) {
    console.error('Change password error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}

module.exports = {
  login,
  me,
  register,
  logout,
  changePassword,
}