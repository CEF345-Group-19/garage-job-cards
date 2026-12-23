const router = require('express').Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));
router.use('/auth', require('./auth.routes'));
router.use('/users', require('./users.routes'));
router.use('/customers', require('./customers.routes'));
router.use('/vehicles', require('./vehicles.routes'));
router.use('/job-cards', require('./jobCards.routes'));

module.exports = router;
