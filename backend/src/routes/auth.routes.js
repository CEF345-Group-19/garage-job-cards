const router = require('express').Router();
const { todo } = require('../controllers/stub');

router.post('/register', todo('register'));
router.post('/login', todo('login'));
router.get('/me', require('../middleware/auth').requireAuth, (req, res) =>
  res.json(req.user)
);

module.exports = router;
