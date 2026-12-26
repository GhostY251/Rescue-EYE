const express = require('express')
const usersController = require('../controllers/users.controller')
const auth = require('../middleware/auth')
const validate = require('../middleware/validate')
const { updateUserSchema } = require('../validations/users.validation')

const router = express.Router()

router.get('/', auth('ADMIN'), usersController.list)
router.get('/:id', auth('ADMIN'), usersController.getById)
router.patch('/:id', auth('ADMIN'), validate(updateUserSchema), usersController.update)
router.delete('/:id', auth('ADMIN'), usersController.deactivate)

module.exports = router