const notFound = (req, res) =>
  res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });

const UNIQUE_MESSAGES = {
  customers_garage_email_uq: 'A customer with this email already exists',
  vehicles_garage_plate_uq: 'A vehicle with this plate number already exists',
  users_email_key: 'A user with this email already exists',
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message;

  if (err.code === '23505') {
    status = 409;
    message = UNIQUE_MESSAGES[err.constraint] || 'A record with this value already exists';
  } else if (err.code === '23503' || err.code === '23001') {
    status = 409;
    message =
      'This record is linked to other data (vehicles or jobs) and cannot be deleted. Remove or reassign the linked records first';
  } else if (err.code === '22P02') {
    status = 400;
    message = 'Invalid input';
  }

  if (status >= 500) {
    console.error(err);
    message = 'Server error';
  }

  const body = { error: message };
  if (err.details) body.details = err.details;
  res.status(status).json(body);
};

module.exports = { notFound, errorHandler };
