import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'garcard-backend',
    timestamp: new Date().toISOString(),
  });
});

export default router;
