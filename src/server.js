const express = require('express')
const dotenv = require('dotenv')
const cors = require('cors')
dotenv.config()

const app = express()
app.use(express.json())
app.use(cors())

app.use(cors({
  origin: 'http://localhost:3001', 
  credentials: true, 
}))
// routes
app.use('/auth', require('./routes/auth'))
app.use('/users', require('./routes/users'))
app.use('/robots', require('./routes/robots'))
app.use('/notifications', require('./routes/notifications'))

// health check
app.get('/health', (req, res) => res.json({ status: 'ok' }))

const PORT = process.env.PORT || 3000
app.listen(PORT, () => console.log(`Server running on port ${PORT}`))