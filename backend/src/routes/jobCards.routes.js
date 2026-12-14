const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { todo } = require('../controllers/stub');

router.use(requireAuth);

router.get('/', todo('list job cards'));
router.get('/:id', todo('get job card'));
router.get('/:id/pdf', todo('download/print job card PDF'));
router.post('/', requireRole('receptionist', 'admin'), todo('create job card'));
router.patch('/:id', requireRole('receptionist', 'garage', 'admin'), todo('update job card'));
router.delete('/:id', requireRole('admin'), todo('delete job card'));

module.exports = router;
