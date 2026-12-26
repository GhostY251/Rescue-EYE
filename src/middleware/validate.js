const { ZodError } = require('zod')

/**
 * Generic validation middleware factory.
 * Pass a Zod schema, it validates req.body and either
 * attaches the parsed, type-safe data back to req.body
 * or responds with a structured 400 error.
 */
const validate = (schema) => {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req.body)
      req.body = parsed
      next()
    } catch (err) {
      if (err instanceof ZodError) {
        const errors = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }))
        return res.status(400).json({ error: 'Validation failed', details: errors })
      }
      next(err)
    }
  }
}

module.exports = validate