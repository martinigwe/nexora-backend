const express = require("express");
const dotenv = require("dotenv");
const sequelize = require("../config/database");

// dotenv.config();

// const app = express();

// app.use(express.json());

// app.get("/", (req, res) => {
//     res.send("Welcome to Nexora API");
// });

// const PORT = process.env.PORT || 3000;

// sequelize.authenticate()
//     .then(() => {
//         console.log("PostgreSQL connected successfully");

//         app.listen(PORT, () => {
//             console.log(`Server running on port ${PORT}`);
//         });
//     })
//     .catch((error) => {
//         console.error("PostgreSQL connection failed:", error);
//     });



// Load models and relationships
require("./models");

const authRoutes = require("./routes/authRoutes");
const testRoutes = require("./routes/testRoutes");
const businessRoutes = require("./routes/businessRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const saleRoutes = require("./routes/saleRoutes");
const employeeRoutes = require("./routes/employeeRoutes");

dotenv.config();

const app = express();

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/test", testRoutes);
app.use("/api/businesses", businessRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/sales", saleRoutes);
app.use("/api/employees", employeeRoutes);

app.get("/", (req, res) => {
    res.send("Welcome to Nexora API");
});

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        await sequelize.authenticate();

        console.log("PostgreSQL connected successfully");
        console.log("Nexora models loaded successfully");

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("PostgreSQL connection failed:", error);
    }
}

startServer();