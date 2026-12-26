const express = require('express')
const dotenv = require('dotenv')
const cors = require('cors')
const helmet = require('helmet')

dotenv.config()

const { generalLimiter } = require('./middleware/rateLimiter')

const app = express()

app.use(helmet())

app.use(cors({
  origin: 'http://localhost:3001',
  credentials: true,
}))

app.use(express.json())

app.use(generalLimiter)

// routes
app.use('/auth', require('./routes/auth'))
app.use('/users', require('./routes/users'))
app.use('/robots', require('./routes/robots'))
app.use('/notifications', require('./routes/notifications'))

// health check
app.get('/health', (req, res) => res.json({ status: 'ok' }))

const PORT = process.env.PORT || 3000
app.listen(PORT, () => console.log(`Server running on port ${PORT}`))