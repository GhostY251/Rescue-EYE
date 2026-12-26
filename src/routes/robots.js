const express = require('express')
const robotsController = require('../controllers/robots.controller')
const auth = require('../middleware/auth')
const validate = require('../middleware/validate')
const {
  createRobotSchema,
  updateRobotSchema,
  assignSchema,
  controlSchema,
} = require('../validations/robots.validation')

const router = express.Router()

router.get('/', auth(), robotsController.list)
router.get('/:id', auth(), robotsController.getById)
router.post('/', auth('ADMIN'), validate(createRobotSchema), robotsController.create)
router.patch('/:id', auth('ADMIN'), validate(updateRobotSchema), robotsController.update)
router.delete('/:id', auth('ADMIN'), robotsController.decommission)
router.post('/:id/assign', auth('ADMIN'), validate(assignSchema), robotsController.assign)
router.delete('/:id/assign/:userId', auth('ADMIN'), robotsController.unassign)
router.patch('/:id/control', auth(), validate(controlSchema), robotsController.control)
router.get('/:id/state', auth(), robotsController.getState)

module.exports = router