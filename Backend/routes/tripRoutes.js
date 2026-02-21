const express = require("express");
const router = express.Router();
const { Pool } = require("pg");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});


// CREATE TRIP (Dispatcher)
router.post(
    "/",
    authenticate,
    authorize(["dispatcher"]),
    async (req, res) => {
        try {
            const { vehicle_id, driver_id, origin, destination, cargo_weight } = req.body;

            // 1️⃣ Get vehicle
            const vehicleResult = await pool.query(
                "SELECT * FROM vehicles WHERE id = $1",
                [vehicle_id]
            );

            if (vehicleResult.rows.length === 0) {
                return res.status(404).json({ error: "Vehicle not found" });
            }

            const vehicle = vehicleResult.rows[0];

            // 2️⃣ Check vehicle availability
            if (vehicle.status !== "available") {
                return res.status(400).json({ error: "Vehicle not available" });
            }

            // 3️⃣ Capacity validation
            if (cargo_weight > vehicle.max_capacity) {
                return res.status(400).json({
                    error: "Cargo exceeds vehicle capacity",
                });
            }

            // 4️⃣ Get driver
            const driverResult = await pool.query(
                "SELECT * FROM drivers WHERE id = $1",
                [driver_id]
            );

            if (driverResult.rows.length === 0) {
                return res.status(404).json({ error: "Driver not found" });
            }

            const driver = driverResult.rows[0];

            // 5️⃣ Check license expiry
            const today = new Date();
            const expiry = new Date(driver.license_expiry);

            if (expiry < today) {
                return res.status(400).json({
                    error: "Driver license expired",
                });
            }

            // 6️⃣ Create trip
            const tripResult = await pool.query(
                `INSERT INTO trips (vehicle_id, driver_id, origin, destination, cargo_weight, status)
       VALUES ($1,$2,$3,$4,$5,'dispatched')
       RETURNING *`,
                [vehicle_id, driver_id, origin, destination, cargo_weight]
            );

            // 7️⃣ Update vehicle status
            await pool.query(
                "UPDATE vehicles SET status = 'on_trip' WHERE id = $1",
                [vehicle_id]
            );

            // 8️⃣ Update driver status
            await pool.query(
                "UPDATE drivers SET status = 'on_trip' WHERE id = $1",
                [driver_id]
            );

            res.status(201).json(tripResult.rows[0]);

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: "Error creating trip" });
        }
    });


// GET ALL TRIPS
router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT trips.*, vehicles.name AS vehicle_name, drivers.name AS driver_name
      FROM trips
      JOIN vehicles ON trips.vehicle_id = vehicles.id
      JOIN drivers ON trips.driver_id = drivers.id
      ORDER BY trips.id DESC
    `);

        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error fetching trips" });
    }
});

// COMPLETE TRIP
router.patch(
    "/:id/complete",
    authenticate,
    authorize(["dispatcher"]),
    async (req, res) => {
        try {
            const { id } = req.params;
            const { end_odometer } = req.body;

            const tripResult = await pool.query(
                "SELECT * FROM trips WHERE id = $1",
                [id]
            );

            if (tripResult.rows.length === 0) {
                return res.status(404).json({ error: "Trip not found" });
            }

            const trip = tripResult.rows[0];

            // update trip
            await pool.query(
                "UPDATE trips SET status = 'completed', end_odometer = $1 WHERE id = $2",
                [end_odometer, id]
            );

            // free vehicle
            await pool.query(
                "UPDATE vehicles SET status = 'available' WHERE id = $1",
                [trip.vehicle_id]
            );

            // free driver
            await pool.query(
                "UPDATE drivers SET status = 'on_duty' WHERE id = $1",
                [trip.driver_id]
            );

            res.json({ message: "Trip completed successfully" });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: "Error completing trip" });
        }
    });

module.exports = router;
