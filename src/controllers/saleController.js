const { Sale, SaleItem, Product, Business } = require("../models");
const sequelize = require("../../config/database");
const { Op } = require("sequelize");

const createSale = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const { businessId, paymentMethod, items } = req.body;

    // Validate required fields
    if (!businessId || !paymentMethod || !items || !Array.isArray(items) || items.length === 0) {
      await transaction.rollback();

      return res.status(400).json({
        message: "Business ID, payment method and sale items are required",
      });
    }

    // Check business ownership
    // Check that the business exists
  const business = await Business.findByPk(businessId, {
    transaction,
  });

  if (!business) {
    await transaction.rollback();

    return res.status(404).json({
      message: "Business not found",
    });
  }

  // Check that the logged-in user belongs to this business
  if (req.user.businessId !== Number(businessId)) {
    await transaction.rollback();

    return res.status(403).json({
      message: "You do not have access to this business",
    });
  }

    let totalAmount = 0;
    const saleItems = [];

    // Check every product
    for (const item of items) {
      const { productId, quantity } = item;

      if (!productId || !quantity || quantity <= 0) {
        await transaction.rollback();

        return res.status(400).json({
          message: "Each item must have a valid product ID and quantity",
        });
      }

      const product = await Product.findOne({
        where: {
          id: productId,
          businessId,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!product) {
        await transaction.rollback();

        return res.status(404).json({
          message: `Product ${productId} not found`,
        });
      }

      // Check stock
      if (product.quantity < quantity) {
        await transaction.rollback();

        return res.status(400).json({
          message: `Not enough stock for ${product.name}. Available stock: ${product.quantity}`,
        });
      }

      const unitPrice = Number(product.price);
      const subtotal = unitPrice * quantity;

      totalAmount += subtotal;

      saleItems.push({
        product,
        productId,
        quantity,
        unitPrice,
        subtotal,
      });
    }

    // Create the sale
    const sale = await Sale.create(
      {
        businessId,
        userId: req.user.id,
        totalAmount,
        paymentMethod,
      },
      { transaction }
    );

    // Create sale items and reduce stock
    for (const item of saleItems) {
      await SaleItem.create(
        {
          saleId: sale.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
        },
        { transaction }
      );

      // Reduce product stock
      item.product.quantity -= item.quantity;

      await item.product.save({ transaction });
    }

    // Commit everything
    await transaction.commit();

    return res.status(201).json({
      message: "Sale created successfully",
      sale: {
        id: sale.id,
        businessId: sale.businessId,
        userId: sale.userId,
        totalAmount: sale.totalAmount,
        paymentMethod: sale.paymentMethod,
      },
      items: saleItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
      })),
    });
  } catch (error) {
    await transaction.rollback();

    console.error("Create sale error:", error);

    return res.status(500).json({
      message: "Something went wrong while creating the sale",
    });
  }
};

const getSales = async (req, res) => {
  try {
    const { businessId } = req.params;

    // Check that the business belongs to the logged-in owner
    const business = await Business.findOne({
      where: {
        id: businessId,
        ownerId: req.user.id,
      },
    });

    if (!business) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    const sales = await Sale.findAll({
      where: {
        businessId,
      },
      include: [
  {
    model: SaleItem,
    as: "items",
    include: [
      {
        model: Product,
        as: "product",
      },
    ],
  },
],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      sales,
    });
  } catch (error) {
    console.error("Get sales error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

const getSaleById = async (req, res) => {
  try {
    const { saleId } = req.params;

    // Find the sale
    const sale = await Sale.findByPk(saleId, {
      include: [
        {
          model: SaleItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
            },
          ],
        },
      ],
    });

    // Sale doesn't exist
    if (!sale) {
      return res.status(404).json({
        message: "Sale not found",
      });
    }

    // Check that the logged-in user belongs to the same business
    if (req.user.businessId !== Number(sale.businessId)) {
      return res.status(403).json({
        message: "You do not have access to this sale",
      });
    }

    return res.status(200).json({
      sale,
    });
  } catch (error) {
    console.error("Get sale error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


const calculateGrowth = (current, previous) => {
  if (previous === 0) {
    if (current === 0) return 0;

    return null;
  }

  return ((current - previous) / previous) * 100;
};


const getSalesComparison = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { startDate, endDate } = req.query;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Dates are required
    if (!startDate || !endDate) {
      return res.status(400).json({
        message: "startDate and endDate are required",
      });
    }

    // Convert YYYY-MM-DD into a UTC date
    const parseDate = (dateString) => {
      const [year, month, day] = dateString.split("-").map(Number);

      return new Date(Date.UTC(year, month - 1, day));
    };

    // Convert date back to YYYY-MM-DD
    const formatDate = (date) => {
      return date.toISOString().split("T")[0];
    };

    // Current period
    const currentStart = parseDate(startDate);
    const currentEnd = parseDate(endDate);

    // Calculate number of days in current period
    const periodLength =
      Math.round(
        (currentEnd - currentStart) / (1000 * 60 * 60 * 24)
      ) + 1;

    // The day after the current period
    const currentEndExclusive = new Date(currentEnd);

    currentEndExclusive.setUTCDate(
      currentEndExclusive.getUTCDate() + 1
    );

    // Previous period starts the same number of days before
    const previousStart = new Date(currentStart);

    previousStart.setUTCDate(
      previousStart.getUTCDate() - periodLength
    );

    // Previous period ends exactly when current period starts
    const previousEnd = new Date(currentStart);

    // Get current-period sales
    const currentSales = await Sale.findAll({
      where: {
        businessId,
        createdAt: {
          [Op.gte]: currentStart,
          [Op.lt]: currentEndExclusive,
        },
      },
    });

    // Get previous-period sales
    const previousSales = await Sale.findAll({
      where: {
        businessId,
        createdAt: {
          [Op.gte]: previousStart,
          [Op.lt]: previousEnd,
        },
      },
    });

    // Calculate current revenue
    const currentRevenue = currentSales.reduce(
      (total, sale) => total + Number(sale.totalAmount),
      0
    );

    // Calculate previous revenue
    const previousRevenue = previousSales.reduce(
      (total, sale) => total + Number(sale.totalAmount),
      0
    );

    // Calculate average transaction value
    const currentAverageTransactionValue =
      currentSales.length > 0
        ? currentRevenue / currentSales.length
        : 0;

    const previousAverageTransactionValue =
      previousSales.length > 0
        ? previousRevenue / previousSales.length
        : 0;

    // Calculate total items sold in current period
    const currentItemsSold = await SaleItem.sum("quantity", {
      where: {
        saleId: {
          [Op.in]: currentSales.map((sale) => sale.id),
        },
      },
    });

    // Calculate total items sold in previous period
    const previousItemsSold = await SaleItem.sum("quantity", {
      where: {
        saleId: {
          [Op.in]: previousSales.map((sale) => sale.id),
        },
      },
    });

    // Calculate revenue growth
    const revenueGrowth = calculateGrowth(
      currentRevenue,
      previousRevenue
    );

    // Calculate transaction growth
    const transactionGrowth = calculateGrowth(
      currentSales.length,
      previousSales.length
    );

    // Calculate items sold growth
    const itemsSoldGrowth = calculateGrowth(
      currentItemsSold || 0,
      previousItemsSold || 0
    );

    // Calculate average transaction value growth
    const averageTransactionValueGrowth = calculateGrowth(
      currentAverageTransactionValue,
      previousAverageTransactionValue
    );

    // Send response
    return res.status(200).json({
      comparison: {
        currentPeriod: {
          startDate,
          endDate,
          revenue: currentRevenue,
          transactions: currentSales.length,
          itemsSold: currentItemsSold || 0,
          averageTransactionValue: currentAverageTransactionValue,
        },

        previousPeriod: {
          startDate: formatDate(previousStart),
          endDate: formatDate(
            new Date(previousEnd.getTime() - 1)
          ),
          revenue: previousRevenue,
          transactions: previousSales.length,
          itemsSold: previousItemsSold || 0,
          averageTransactionValue: previousAverageTransactionValue,
        },

        growth: {
          revenue: revenueGrowth,
          transactions: transactionGrowth,
          itemsSold: itemsSoldGrowth,
          averageTransactionValue: averageTransactionValueGrowth,
        },
      },
    });
  } catch (error) {
    console.error("Get sales comparison error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


const getSalesSummary = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { startDate, endDate } = req.query;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Create the sales filter
    const salesWhere = {
      businessId,
    };

    // Filter sales by date range if dates were provided
    if (startDate && endDate) {
      salesWhere.createdAt = {
        [Op.between]: [
          new Date(`${startDate}T00:00:00`),
          new Date(`${endDate}T23:59:59`),
        ],
      };
    }

    // Get sales with their sale items and products
    const sales = await Sale.findAll({
      where: salesWhere,
      include: [
        {
          model: SaleItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
            },
          ],
        },
      ],
    });

    // No sales found
    if (sales.length === 0) {
      return res.status(200).json({
        summary: {
          totalRevenue: 0,
          numberOfTransactions: 0,
          totalItemsSold: 0,
          averageTransactionValue: 0,
          bestSellingProduct: null,
        },
      });
    }

    let totalRevenue = 0;
    let totalItemsSold = 0;

    const productSales = {};

    // Analyze every sale
    for (const sale of sales) {
      totalRevenue += Number(sale.totalAmount);

      for (const item of sale.items) {
        totalItemsSold += item.quantity;

        const productId = item.productId;
        const productName = item.product
          ? item.product.name
          : "Unknown Product";

        if (!productSales[productId]) {
          productSales[productId] = {
            productId,
            productName,
            quantitySold: 0,
            revenue: 0,
          };
        }

        productSales[productId].quantitySold += item.quantity;
        productSales[productId].revenue += Number(item.subtotal);
      }
    }

    // Calculate average transaction value
    const averageTransactionValue =
      totalRevenue / sales.length;

    // Find best-selling product
    const bestSellingProduct = Object.values(productSales).sort(
      (a, b) => b.quantitySold - a.quantitySold
    )[0];

    return res.status(200).json({
      summary: {
        totalRevenue,
        numberOfTransactions: sales.length,
        totalItemsSold,
        averageTransactionValue,
        bestSellingProduct,
      },
    });
  } catch (error) {
    console.error("Get sales summary error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


const getProductSales = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { rankBy = "quantity" } = req.query;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Validate ranking option
    if (!["quantity", "revenue"].includes(rankBy)) {
      return res.status(400).json({
        message: "rankBy must be either quantity or revenue",
      });
    }

    // Get all sales for this business
    const sales = await Sale.findAll({
      where: {
        businessId,
      },
      include: [
        {
          model: SaleItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
            },
          ],
        },
      ],
    });

    // Store product sales information
    const productSales = {};

    for (const sale of sales) {
      for (const item of sale.items) {
        const productId = item.productId;

        const productName = item.product
          ? item.product.name
          : "Unknown Product";

        if (!productSales[productId]) {
          productSales[productId] = {
            productId,
            productName,
            quantitySold: 0,
            revenue: 0,
          };
        }

        productSales[productId].quantitySold += item.quantity;

        productSales[productId].revenue += Number(
          item.subtotal
        );
      }
    }

    // Convert object into array
    const products = Object.values(productSales);

    // Sort products according to rankBy
    if (rankBy === "quantity") {
      products.sort(
        (a, b) => b.quantitySold - a.quantitySold
      );
    }

    if (rankBy === "revenue") {
      products.sort(
        (a, b) => b.revenue - a.revenue
      );
    }

    return res.status(200).json({
      rankBy,
      products,
    });
  } catch (error) {
    console.error("Get product sales error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};



const getProductSalesGrowth = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { startDate, endDate } = req.query;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Dates are required
    if (!startDate || !endDate) {
      return res.status(400).json({
        message: "startDate and endDate are required",
      });
    }

    // Convert YYYY-MM-DD into UTC date
    const parseDate = (dateString) => {
      const [year, month, day] = dateString.split("-").map(Number);

      return new Date(Date.UTC(year, month - 1, day));
    };

    // Convert date back to YYYY-MM-DD
    const formatDate = (date) => {
      return date.toISOString().split("T")[0];
    };

    // Current period
    const currentStart = parseDate(startDate);
    const currentEnd = parseDate(endDate);

    // Calculate number of days in the current period
    const periodLength =
      Math.round(
        (currentEnd - currentStart) / (1000 * 60 * 60 * 24)
      ) + 1;

    // Current period end is exclusive
    const currentEndExclusive = new Date(currentEnd);

    currentEndExclusive.setUTCDate(
      currentEndExclusive.getUTCDate() + 1
    );

    // Previous period starts the same number of days before
    const previousStart = new Date(currentStart);

    previousStart.setUTCDate(
      previousStart.getUTCDate() - periodLength
    );

    // Previous period ends when current period starts
    const previousEnd = new Date(currentStart);

    // Get current-period sales
    const currentSales = await Sale.findAll({
      where: {
        businessId,
        createdAt: {
          [Op.gte]: currentStart,
          [Op.lt]: currentEndExclusive,
        },
      },
      include: [
        {
          model: SaleItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
            },
          ],
        },
      ],
    });

    // Get previous-period sales
    const previousSales = await Sale.findAll({
      where: {
        businessId,
        createdAt: {
          [Op.gte]: previousStart,
          [Op.lt]: previousEnd,
        },
      },
      include: [
        {
          model: SaleItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
            },
          ],
        },
      ],
    });

    // Store current-period product sales
    const currentProductSales = {};

    for (const sale of currentSales) {
      for (const item of sale.items) {
        const productId = item.productId;

        const productName = item.product
          ? item.product.name
          : "Unknown Product";

        if (!currentProductSales[productId]) {
          currentProductSales[productId] = {
            productId,
            productName,
            quantitySold: 0,
            revenue: 0,
          };
        }

        currentProductSales[productId].quantitySold += item.quantity;

        currentProductSales[productId].revenue += Number(
          item.subtotal
        );
      }
    }

    // Store previous-period product sales
    const previousProductSales = {};

    for (const sale of previousSales) {
      for (const item of sale.items) {
        const productId = item.productId;

        const productName = item.product
          ? item.product.name
          : "Unknown Product";

        if (!previousProductSales[productId]) {
          previousProductSales[productId] = {
            productId,
            productName,
            quantitySold: 0,
            revenue: 0,
          };
        }

        previousProductSales[productId].quantitySold += item.quantity;

        previousProductSales[productId].revenue += Number(
          item.subtotal
        );
      }
    }

    // Get every product that appeared in either period
    const productIds = new Set([
      ...Object.keys(currentProductSales),
      ...Object.keys(previousProductSales),
    ]);

    const products = [];

    for (const productId of productIds) {
      const current = currentProductSales[productId];
      const previous = previousProductSales[productId];

      const currentQuantity = current
        ? current.quantitySold
        : 0;

      const previousQuantity = previous
        ? previous.quantitySold
        : 0;

      const currentRevenue = current
        ? current.revenue
        : 0;

      const previousRevenue = previous
        ? previous.revenue
        : 0;

      const quantityGrowth = calculateGrowth(
        currentQuantity,
        previousQuantity
      );

      const revenueGrowth = calculateGrowth(
        currentRevenue,
        previousRevenue
      );

      let trend = "unchanged";

      

      if (previousQuantity === 0 && currentQuantity > 0) {
        trend = "new";
      } else if (previousQuantity > 0 && currentQuantity > previousQuantity) {
        trend = "growing";
      } else if (currentQuantity < previousQuantity) {
        trend = "declining";
      }

      products.push({
        productId: Number(productId),
        productName: current
          ? current.productName
          : previous.productName,

        currentPeriod: {
          quantitySold: currentQuantity,
          revenue: currentRevenue,
        },

        previousPeriod: {
          quantitySold: previousQuantity,
          revenue: previousRevenue,
        },

        growth: {
          quantity: quantityGrowth,
          revenue: revenueGrowth,
        },

        trend,
      });
    }

    // Put growing products first, then unchanged, then declining
    products.sort((a, b) => {
      const order = {
        growing: 1,
        new: 2,
        unchanged: 3,
        declining: 4,
      };

      return order[a.trend] - order[b.trend];
    });

    return res.status(200).json({
      comparison: {
        currentPeriod: {
          startDate,
          endDate,
        },

        previousPeriod: {
          startDate: formatDate(previousStart),
          endDate: formatDate(
            new Date(previousEnd.getTime() - 1)
          ),
        },
      },

      products,
    });
  } catch (error) {
    console.error("Get product sales growth error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};



const getDailySalesTrend = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { startDate, endDate } = req.query;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Dates are required
    if (!startDate || !endDate) {
      return res.status(400).json({
        message: "startDate and endDate are required",
      });
    }

    // Convert YYYY-MM-DD into UTC date
    const parseDate = (dateString) => {
      const [year, month, day] = dateString.split("-").map(Number);

      return new Date(Date.UTC(year, month - 1, day));
    };

    const currentStart = parseDate(startDate);
    const currentEnd = parseDate(endDate);

    // End date is exclusive
    const endExclusive = new Date(currentEnd);

    endExclusive.setUTCDate(
      endExclusive.getUTCDate() + 1
    );

    // Get sales within the requested period
    const sales = await Sale.findAll({
      where: {
        businessId,
        createdAt: {
          [Op.gte]: currentStart,
          [Op.lt]: endExclusive,
        },
      },
      include: [
        {
          model: SaleItem,
          as: "items",
        },
      ],
      order: [["createdAt", "ASC"]],
    });

    // Store daily sales
    const dailySales = {};

    for (const sale of sales) {
      const date = sale.createdAt.toLocaleDateString("en-CA", {
        timeZone: "Africa/Lagos",
      });

      if (!dailySales[date]) {
        dailySales[date] = {
          date,
          revenue: 0,
          transactions: 0,
          itemsSold: 0,
        };
      }

      // Add sale revenue
      dailySales[date].revenue += Number(
        sale.totalAmount
      );

      // Count transaction
      dailySales[date].transactions += 1;

      // Count items sold
      for (const item of sale.items) {
        dailySales[date].itemsSold += item.quantity;
      }
    }

    // Create a complete daily trend
    const trend = [];

    const currentDate = new Date(currentStart);

    while (currentDate < endExclusive) {
      const date = currentDate.toLocaleDateString("en-CA", {
        timeZone: "Africa/Lagos",
      });

      // Use existing sales data if available
      if (dailySales[date]) {
        trend.push(dailySales[date]);
      } else {
        // Add zero values for days with no sales
        trend.push({
          date,
          revenue: 0,
          transactions: 0,
          itemsSold: 0,
        });
      }

      // Move to the next day
      currentDate.setUTCDate(
        currentDate.getUTCDate() + 1
      );
    }

    return res.status(200).json({
      period: {
        startDate,
        endDate,
      },
      trend,
    });
  } catch (error) {
    console.error("Get daily sales trend error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


const getDayOfWeekSales = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { startDate, endDate } = req.query;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Dates are required
    if (!startDate || !endDate) {
      return res.status(400).json({
        message: "startDate and endDate are required",
      });
    }

    // Convert YYYY-MM-DD into UTC date
    const parseDate = (dateString) => {
      const [year, month, day] = dateString.split("-").map(Number);

      return new Date(Date.UTC(year, month - 1, day));
    };

    const currentStart = parseDate(startDate);
    const currentEnd = parseDate(endDate);

    // End date is exclusive
    const endExclusive = new Date(currentEnd);

    endExclusive.setUTCDate(
      endExclusive.getUTCDate() + 1
    );

    // Get sales within the requested period
    const sales = await Sale.findAll({
      where: {
        businessId,
        createdAt: {
          [Op.gte]: currentStart,
          [Op.lt]: endExclusive,
        },
      },
      include: [
        {
          model: SaleItem,
          as: "items",
        },
      ],
      order: [["createdAt", "ASC"]],
    });

    // Prepare all days of the week
    const daysOfWeek = {
      Sunday: {
        day: "Sunday",
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
      },
      Monday: {
        day: "Monday",
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
      },
      Tuesday: {
        day: "Tuesday",
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
      },
      Wednesday: {
        day: "Wednesday",
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
      },
      Thursday: {
        day: "Thursday",
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
      },
      Friday: {
        day: "Friday",
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
      },
      Saturday: {
        day: "Saturday",
        revenue: 0,
        transactions: 0,
        itemsSold: 0,
      },
    };

    // Group sales by day of the week
    for (const sale of sales) {
      const date = sale.createdAt.toLocaleDateString("en-CA", {
        timeZone: "Africa/Lagos",
      });

      // Create a date object from the Lagos calendar date
      const [year, month, day] = date.split("-").map(Number);

      const localDate = new Date(
        Date.UTC(year, month - 1, day)
      );

      const dayName = localDate.toLocaleDateString("en-US", {
        weekday: "long",
        timeZone: "UTC",
      });

      daysOfWeek[dayName].revenue += Number(
        sale.totalAmount
      );

      daysOfWeek[dayName].transactions += 1;

      for (const item of sale.items) {
        daysOfWeek[dayName].itemsSold += item.quantity;
      }
    }

    // Convert object to array
    const analysis = Object.values(daysOfWeek);

    // Sort by revenue from highest to lowest
    analysis.sort((a, b) => b.revenue - a.revenue);

    return res.status(200).json({
      period: {
        startDate,
        endDate,
      },
      analysis,
    });
  } catch (error) {
    console.error("Get day of week sales error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};


const getMonthlySalesTrend = async (req, res) => {
  try {
    const { businessId } = req.params;
    const { startDate, endDate } = req.query;

    // Check that the business exists
    const business = await Business.findByPk(businessId);

    if (!business) {
      return res.status(404).json({
        message: "Business not found",
      });
    }

    // Check that the logged-in user belongs to this business
    if (req.user.businessId !== Number(businessId)) {
      return res.status(403).json({
        message: "You do not have access to this business",
      });
    }

    // Dates are required
    if (!startDate || !endDate) {
      return res.status(400).json({
        message: "startDate and endDate are required",
      });
    }

    // Convert YYYY-MM-DD into UTC date
    const parseDate = (dateString) => {
      const [year, month, day] = dateString.split("-").map(Number);

      return new Date(Date.UTC(year, month - 1, day));
    };

    const currentStart = parseDate(startDate);
    const currentEnd = parseDate(endDate);

    // End date is exclusive
    const endExclusive = new Date(currentEnd);

    endExclusive.setUTCDate(
      endExclusive.getUTCDate() + 1
    );

    // Get sales within the requested period
    const sales = await Sale.findAll({
      where: {
        businessId,
        createdAt: {
          [Op.gte]: currentStart,
          [Op.lt]: endExclusive,
        },
      },
      include: [
        {
          model: SaleItem,
          as: "items",
        },
      ],
      order: [["createdAt", "ASC"]],
    });

    // Store monthly sales
    const monthlySales = {};

    for (const sale of sales) {
      // Convert sale date to Lagos calendar date
      const date = sale.createdAt.toLocaleDateString("en-CA", {
        timeZone: "Africa/Lagos",
      });

      // Get year and month
      const [year, month] = date.split("-");

      const monthKey = `${year}-${month}`;

      if (!monthlySales[monthKey]) {
        monthlySales[monthKey] = {
          month: monthKey,
          revenue: 0,
          transactions: 0,
          itemsSold: 0,
        };
      }

      // Add revenue
      monthlySales[monthKey].revenue += Number(
        sale.totalAmount
      );

      // Count transaction
      monthlySales[monthKey].transactions += 1;

      // Count items sold
      for (const item of sale.items) {
        monthlySales[monthKey].itemsSold += item.quantity;
      }
    }

    // Convert object to array
    const trend = Object.values(monthlySales);

    // Sort from oldest to newest
    trend.sort((a, b) => {
      return a.month.localeCompare(b.month);
    });

    return res.status(200).json({
      period: {
        startDate,
        endDate,
      },
      trend,
    });
  } catch (error) {
    console.error("Get monthly sales trend error:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};






module.exports = {
  createSale,
  getSales,
  getSaleById,
  getSalesSummary,
  getSalesComparison,
  getProductSales,
  getProductSalesGrowth,
  getDailySalesTrend,
  getDayOfWeekSales,
  getMonthlySalesTrend
};