import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import customersRouter from './routes/customers.js';
import vehiclesRouter from './routes/vehicles.js';
import estimatesRouter from './routes/estimates.js';
import jobCardsRouter from './routes/jobCards.js';
import usersRouter from './routes/users.js';
import jobRequestsRouter from './routes/jobRequests.js';
import { authenticateRequest } from './middleware/authenticate.js';

import garagesRouter from './routes/garages.js';
import billingRouter from './routes/billing.js';

import paymentsRouter from './routes/payments.js';
import dashboardRouter from './routes/dashboard.js';
import garageSettingsRouter from './routes/garageSettings.js';
import notificationsRouter from './routes/notifications.js';

const clientDistDir = fileURLToPath(new URL('../../client/dist', import.meta.url));

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.use('/api/v1/health', healthRouter);
app.use(authenticateRequest);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/garages', garagesRouter);
app.use('/api/v1', billingRouter);
app.use('/api/v1/invoices', paymentsRouter);
app.use('/api/v1/customers', customersRouter);
app.use('/api/v1/vehicles', vehiclesRouter);
app.use('/api/v1/estimates', estimatesRouter);
app.use('/api/v1/job-cards', jobCardsRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/job-requests', jobRequestsRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/garage/settings', garageSettingsRouter);
app.use('/api/v1/notifications', notificationsRouter);

// Serve built React app from the same Express server when client/dist exists (single deploy).
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get(/^(?!\/api\/).*/, (req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
    },
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status = Number(error.statusCode ?? error.status);
  const statusCode = Number.isInteger(status) && status >= 400 && status <= 599
    ? status
    : 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error(error);
  }

  return res.status(statusCode).json({
    error: {
      code: isServerError ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST',
      message: isServerError ? 'An unexpected error occurred.' : error.message,
    },
  });
});

export default app;




