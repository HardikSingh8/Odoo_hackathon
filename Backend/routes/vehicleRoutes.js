const express = require("express");
const router = express.Router();
const { Pool } = require("pg");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});

// ➕ Create Vehicle
router.post("/", authenticate, authorize(["manager"]), async (req, res) => {
    try {
        const { name, license_plate, type, max_capacity, acquisition_cost } = req.body;

        const result = await pool.query(
            `INSERT INTO vehicles (name, license_plate, type, max_capacity, acquisition_cost)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
            [name, license_plate, type, max_capacity, acquisition_cost]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error creating vehicle" });
    }
});

// 📋 Get All Vehicles
router.get("/", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM vehicles ORDER BY id DESC");
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error fetching vehicles" });
    }
});

module.exports = router;