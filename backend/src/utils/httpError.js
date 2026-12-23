module.exports = (status, message, details) =>
  Object.assign(new Error(message), { status, details });
