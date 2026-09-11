const { User, Business } = require("../models");
const bcrypt = require("bcryptjs");

const createEmployee = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { name, email, password, role } = req.body;

    // Only owner and manager can create employees
    if (req.user.role !== "owner" && req.user.role !== "manager") {
      return res.status(403).json({
        message: "Only owners and managers can create employees",
      });
    }

    // Check that the business exists
    const business = await Business.findOne({
      where: {
        id: businessId,
      },
    });

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Make sure the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Manager cannot create another manager or owner
    if (
      req.user.role === "manager" &&
      (role === "manager" || role === "owner")
    ) {
      return res.status(403).json({
        message: "Managers can only create employees or cashiers",
      });
    }

    // Only valid roles can be created
    const allowedRoles = ["manager", "cashier", "employee"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid employee role",
      });
    }

    // Validate required fields
    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: "Name, email, password and role are required",
      });
    }

    // Check if email already exists
    const existingUser = await User.findOne({
      where: {
        email,
      },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "A user with this email already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create employee
    const employee = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      businessId: Number(businessId),
    });

    return res.status(201).json({
      message: "Employee created successfully",
      employee: {
        id: employee.id,
        name: employee.name,
        email: employee.email,
        role: employee.role,
        businessId: employee.businessId,
      },
    });
  } catch (error) {
    console.error("Create employee error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getEmployees = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Only owner and manager can view employees
    if (req.user.role !== "owner" && req.user.role !== "manager") {
      return res.status(403).json({
        message: "Only owners and managers can view employees",
      });
    }

    // Make sure the user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    const employees = await User.findAll({
      where: {
        businessId: Number(businessId),
      },
      attributes: [
        "id",
        "name",
        "email",
        "role",
        "businessId",
        "createdAt",
        "updatedAt",
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      employees,
    });
  } catch (error) {
    console.error("Get employees error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const deactivateEmployee = async (req, res) => {
  try {
    const { employeeId } = req.params;

    // Only owners and managers can deactivate employees
    if (req.user.role !== "owner" && req.user.role !== "manager") {
      return res.status(403).json({
        message: "Only owners and managers can deactivate employees",
      });
    }

    // Find the employee
    const employee = await User.findByPk(employeeId);

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found",
      });
    }

    // Make sure the employee belongs to the same business
    if (employee.businessId !== req.user.businessId) {
      return res.status(403).json({
        message: "You do not have access to this employee",
      });
    }

    // Nobody should deactivate themselves
    if (employee.id === req.user.id) {
      return res.status(400).json({
        message: "You cannot deactivate your own account",
      });
    }

    // Manager restrictions
    if (req.user.role === "manager") {
      if (employee.role === "owner" || employee.role === "manager") {
        return res.status(403).json({
          message: "Managers can only deactivate cashiers or employees",
        });
      }
    }

    // Owner cannot deactivate another owner
    if (req.user.role === "owner" && employee.role === "owner") {
      return res.status(403).json({
        message: "Owners cannot deactivate another owner",
      });
    }

    // Deactivate
    employee.isActive = false;
    await employee.save();

    return res.status(200).json({
      message: "Employee deactivated successfully",
      employee: {
        id: employee.id,
        name: employee.name,
        role: employee.role,
        businessId: employee.businessId,
        isActive: employee.isActive,
      },
    });
  } catch (error) {
    console.error("Deactivate employee error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const reactivateEmployee = async (req, res) => {
  try {
    const { employeeId } = req.params;

    // Only owners and managers can reactivate employees
    if (req.user.role !== "owner" && req.user.role !== "manager") {
      return res.status(403).json({
        message: "Only owners and managers can reactivate employees",
      });
    }

    const employee = await User.findByPk(employeeId);

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found",
      });
    }

    // Same business check
    if (employee.businessId !== req.user.businessId) {
      return res.status(403).json({
        message: "You do not have access to this employee",
      });
    }

    // Manager restrictions
    if (req.user.role === "manager") {
      if (employee.role === "owner" || employee.role === "manager") {
        return res.status(403).json({
          message: "Managers can only reactivate cashiers or employees",
        });
      }
    }

    // Owner cannot reactivate another owner
    if (req.user.role === "owner" && employee.role === "owner") {
      return res.status(403).json({
        message: "Owners cannot reactivate another owner",
      });
    }

    employee.isActive = true;
    await employee.save();

    return res.status(200).json({
      message: "Employee reactivated successfully",
      employee: {
        id: employee.id,
        name: employee.name,
        role: employee.role,
        businessId: employee.businessId,
        isActive: employee.isActive,
      },
    });
  } catch (error) {
    console.error("Reactivate employee error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const changeEmployeeRole = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { role } = req.body;

    // Only owners and managers can change roles
    if (req.user.role !== "owner" && req.user.role !== "manager") {
      return res.status(403).json({
        message: "Only owners and managers can change employee roles",
      });
    }

    // Validate role
    const allowedRoles = ["manager", "cashier", "employee"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid role",
      });
    }

    const employee = await User.findByPk(employeeId);

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found",
      });
    }

    // Same business check
    if (employee.businessId !== req.user.businessId) {
      return res.status(403).json({
        message: "You do not have access to this employee",
      });
    }

    // Cannot change your own role
    if (employee.id === req.user.id) {
      return res.status(400).json({
        message: "You cannot change your own role",
      });
    }

    // Managers cannot change managers or owners
    if (req.user.role === "manager") {
      if (employee.role === "owner" || employee.role === "manager") {
        return res.status(403).json({
          message: "Managers cannot change the role of owners or managers",
        });
      }

      // Managers cannot promote someone to manager
      if (role === "manager") {
        return res.status(403).json({
          message: "Managers cannot promote employees to manager",
        });
      }
    }

    // Owner cannot create another owner
    if (role === "owner") {
      return res.status(403).json({
        message: "Employees cannot be assigned the owner role",
      });
    }

    employee.role = role;
    await employee.save();

    return res.status(200).json({
      message: "Employee role updated successfully",
      employee: {
        id: employee.id,
        name: employee.name,
        email: employee.email,
        role: employee.role,
        businessId: employee.businessId,
        isActive: employee.isActive,
      },
    });
  } catch (error) {
    console.error("Change employee role error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

module.exports = {
  createEmployee,
  getEmployees,
  deactivateEmployee,
  reactivateEmployee,
  changeEmployeeRole
};
