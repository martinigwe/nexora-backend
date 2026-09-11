const express = require("express");

const {
  createEmployee,
  getEmployees,
  deactivateEmployee,
  reactivateEmployee,
  changeEmployeeRole
} = require("../controllers/employeeController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post(
  "/business/:businessId",
  protect,
  createEmployee
);

router.get(
  "/business/:businessId",
  protect,
  getEmployees
);

router.patch(
  "/:employeeId/deactivate",
  protect,
  deactivateEmployee
);

router.patch(
  "/:employeeId/reactivate",
  protect,
  reactivateEmployee
);

router.patch(
  "/:employeeId/role",
  protect,
  changeEmployeeRole
);

module.exports = router;