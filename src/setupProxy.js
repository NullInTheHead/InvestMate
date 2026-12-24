// CRA runs this only in its local development server.
const quotes = require("../api/quotes");

module.exports = function setupProxy(app) {
  app.all("/api/quotes", quotes);
};
