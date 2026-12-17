const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { todo } = require('../controllers/stub');

router.use(requireAuth);

router.get('/', todo('list vehicles'));
router.post('/', requireRole('receptionist', 'admin'), todo('create vehicle'));
router.get('/:id', todo('get vehicle'));

module.exports = router;
