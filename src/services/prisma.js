const { PrismaClient } = require('@prisma/client')

// Add empty object {}
const prisma = new PrismaClient({})

module.exports = prisma