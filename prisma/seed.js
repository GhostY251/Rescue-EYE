const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcrypt')

// Prisma 7.x requires an options object (can be empty {})
const prisma = new PrismaClient({})

async function main() {
  const hashed = await bcrypt.hash('admin123', 10)

  const admin = await prisma.user.upsert({
    where: { email: 'admin@rescueye.com' },
    update: {},
    create: {
      email: 'admin@rescueye.com',
      password: hashed,
      name: 'Admin',
      role: 'ADMIN'
    }
  })

  console.log('Admin created:', admin.email)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())