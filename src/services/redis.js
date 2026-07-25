const Redis = require('ioredis')

const redis = new Redis({
  host: 'localhost',
  port: 6379,
  password: 'redis_secret',
})

redis.on('connect', () => console.log('✓ Redis connected'))
redis.on('error', (err) => console.error('Redis error:', err))

module.exports = redis