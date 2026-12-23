const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const customers = require('../controllers/customers.controller');
const vehicles = require('../controllers/vehicles.controller');

// Mechanics are kept out on purpose: they may only see a customer's phone on jobs assigned to them.
router.use(requireAuth, requireRole('receptionist', 'admin'));

router.get('/', customers.list);
router.post('/', customers.create);
router.get('/:id/vehicles', vehicles.listByCustomer);
router.get('/:id', customers.get);
router.patch('/:id', customers.update);
router.delete('/:id', requireRole('admin'), customers.remove);

module.exports = router;
