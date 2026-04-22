const express = require('express');
const { body, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const router = express.Router();

// Get all customers
router.get('/', authenticateToken, async (req, res) => {
    try {
        const customers = await executeQuery(`
            SELECT customer_id, first_name, last_name, email, phone, 
                   date_of_birth, address, city, state, postal_code, country,
                   created_at, updated_at
            FROM customers 
            ORDER BY created_at DESC
        `);
        
        res.json(customers);
    } catch (error) {
        console.error('Get customers error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get customer by ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const customerId = req.params.id;
        
        const customers = await executeQuery(`
            SELECT customer_id, first_name, last_name, email, phone, 
                   date_of_birth, address, city, state, postal_code, country,
                   created_at, updated_at
            FROM customers 
            WHERE customer_id = ?
        `, [customerId]);
        
        if (customers.length === 0) {
            return res.status(404).json({ error: 'Customer not found' });
        }
        
        // Get customer's accounts
        const accounts = await executeQuery(`
            SELECT a.account_id, a.account_number, a.balance, a.status, a.opening_date,
                   at.type_name as account_type
            FROM accounts a
            JOIN account_types at ON a.account_type_id = at.account_type_id
            WHERE a.customer_id = ?
            ORDER BY a.opening_date DESC
        `, [customerId]);
        
        const customer = customers[0];
        customer.accounts = accounts;
        
        res.json(customer);
    } catch (error) {
        console.error('Get customer error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create new customer
router.post('/', [
    authenticateToken,
    authorizeRole(['admin', 'banker']),
    body('first_name').notEmpty().withMessage('First name is required'),
    body('last_name').notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
    body('date_of_birth').isISO8601().withMessage('Valid date of birth is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const {
            first_name, last_name, email, phone, date_of_birth,
            address, city, state, postal_code, country
        } = req.body;

        // Check if email already exists
        const existingCustomers = await executeQuery(
            'SELECT customer_id FROM customers WHERE email = ?',
            [email]
        );

        if (existingCustomers.length > 0) {
            return res.status(400).json({ error: 'Email already exists' });
        }

        // Handle optional fields - convert undefined to null
        const phoneValue = phone || null;
        const addressValue = address || null;
        const cityValue = city || null;
        const stateValue = state || null;
        const postalCodeValue = postal_code || null;
        const countryValue = country || null;

        // Create new customer
        const result = await executeQuery(`
            INSERT INTO customers (first_name, last_name, email, phone, date_of_birth, 
                                  address, city, state, postal_code, country)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [first_name, last_name, email, phoneValue, date_of_birth, addressValue, cityValue, stateValue, postalCodeValue, countryValue]);

        res.status(201).json({
            message: 'Customer created successfully',
            customer_id: result.insertId
        });
    } catch (error) {
        console.error('Create customer error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update customer
router.put('/:id', [
    authenticateToken,
    authorizeRole(['admin', 'banker']),
    body('first_name').optional().notEmpty().withMessage('First name cannot be empty'),
    body('last_name').optional().notEmpty().withMessage('Last name cannot be empty'),
    body('email').optional().isEmail().withMessage('Valid email is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const customerId = req.params.id;
        const updates = req.body;

        // Check if customer exists
        const existingCustomers = await executeQuery(
            'SELECT customer_id FROM customers WHERE customer_id = ?',
            [customerId]
        );

        if (existingCustomers.length === 0) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        // Check if email already exists (if updating email)
        if (updates.email) {
            const emailCheck = await executeQuery(
                'SELECT customer_id FROM customers WHERE email = ? AND customer_id != ?',
                [updates.email, customerId]
            );

            if (emailCheck.length > 0) {
                return res.status(400).json({ error: 'Email already exists' });
            }
        }

        // Build dynamic update query
        const updateFields = [];
        const updateValues = [];

        Object.keys(updates).forEach(key => {
            if (updates[key] !== undefined) {
                updateFields.push(`${key} = ?`);
                updateValues.push(updates[key]);
            }
        });

        if (updateFields.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        updateValues.push(customerId);

        const updateQuery = `UPDATE customers SET ${updateFields.join(', ')} WHERE customer_id = ?`;
        await executeQuery(updateQuery, updateValues);

        res.json({ message: 'Customer updated successfully' });
    } catch (error) {
        console.error('Update customer error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete customer
router.delete('/:id', [
    authenticateToken,
    authorizeRole(['admin'])
], async (req, res) => {
    try {
        const customerId = req.params.id;

        // Check if customer has any accounts
        const customerAccounts = await executeQuery(
            'SELECT account_id FROM accounts WHERE customer_id = ?',
            [customerId]
        );

        if (customerAccounts.length > 0) {
            return res.status(400).json({ 
                error: 'Cannot delete customer with existing accounts' 
            });
        }

        // Delete customer
        const result = await executeQuery(
            'DELETE FROM customers WHERE customer_id = ?',
            [customerId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        res.json({ message: 'Customer deleted successfully' });
    } catch (error) {
        console.error('Delete customer error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
