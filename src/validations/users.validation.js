import {z} from 'zod';

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  password: z.string().min(8).max(72).optional(),
})

module.exports = { updateUserSchema }