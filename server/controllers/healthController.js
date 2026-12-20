const mongoose = require("mongoose");

function getHealth(_req, res) {
  const isDatabaseConnected = mongoose.connection.readyState === 1;

  res.status(isDatabaseConnected ? 200 : 503).json({
    status: isDatabaseConnected ? "ok" : "error",
    database: isDatabaseConnected ? "connected" : "disconnected",
  });
}

module.exports = { getHealth };
