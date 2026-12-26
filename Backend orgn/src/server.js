import app from './app.js';

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error('PORT must be an integer between 0 and 65535.');
}

const server = app.listen(port, () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address !== null
    ? address.port
    : port;

  console.log(`GARCARD API listening on port ${actualPort}`);
});

function shutdown(signal) {
  console.log(`${signal} received; closing the HTTP server.`);
  server.close((error) => {
    if (error) {
      console.error('Failed to close the HTTP server cleanly.', error);
      process.exitCode = 1;
    }
  });
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
