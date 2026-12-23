const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const vehicles = require('../controllers/vehicles.controller');

router.use(requireAuth); // any logged-in role; customers only see their own vehicles

router.get('/', vehicles.list); // ?plate= ?search= ?customer_id= ?page= ?limit=
router.post('/', requireRole('receptionist', 'admin'), vehicles.create);
router.get('/:id/history', vehicles.history);
router.get('/:id', vehicles.get);
router.patch('/:id', requireRole('receptionist', 'admin'), vehicles.update);
router.delete('/:id', requireRole('admin'), vehicles.remove);

module.exports = router;
