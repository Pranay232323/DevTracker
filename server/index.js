require("dotenv").config();

const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const connectDatabase = require("./config/db");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");
const healthRoutes = require("./routes/healthRoutes");
const issueRoutes = require("./routes/issueRoutes");

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : "*";

app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use("/api/health", healthRoutes);
app.use("/api/issues", issueRoutes);
app.use(notFound);
app.use(errorHandler);

async function startServer() {
  await connectDatabase();

  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exitCode = 1;
});
