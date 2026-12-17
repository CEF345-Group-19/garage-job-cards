// Placeholder handler until a real controller is written.
const todo = (name) => (req, res) =>
  res.status(501).json({ error: `${name} not implemented yet` });

module.exports = { todo };
