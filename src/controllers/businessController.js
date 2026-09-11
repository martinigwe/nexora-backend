const { Business } = require("../models");

const createBusiness = async (req, res)=> {
    try {
        const {name} = req.body;

        if (!name) {
            return res.status(400).json({
                message: "Business name is required",
            });
        }

        const business = await Business.create({
            name,
            ownerId: req.user.id,
        });

        return res.status(201).json({
            message: "Business is created",
            business,
        })
    }

    catch (error) {
    console.error("Create business error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }


}

const getMyBusinesses = async (req, res) => {
  try {
    const businesses = await Business.findAll({
      where: {
        ownerId: req.user.id,
      },
    });

    return res.status(200).json({
      businesses,
    });
  } catch (error) {
    console.error("Get businesses error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

module.exports = {
  createBusiness,
  getMyBusinesses,
};