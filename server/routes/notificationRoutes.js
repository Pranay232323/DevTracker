const express = require("express");
const { param } = require("express-validator");
const { getNotifications, markAllRead, markRead } = require("../controllers/notificationsController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get("/", getNotifications);
router.patch("/read-all", markAllRead);
router.patch("/:id/read", param("id").isMongoId().withMessage("Invalid notification ID"), validateRequest, markRead);

module.exports = router;
