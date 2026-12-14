const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { todo } = require('../controllers/stub');

router.use(requireAuth, requireRole('admin'));

router.get('/', todo('list users'));
router.patch('/:id', todo('update user'));
router.delete('/:id', todo('delete user'));

module.exports = router;
