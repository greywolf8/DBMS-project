const express = require('express');
const { body, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const router = express.Router();

// Get all accounts
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { customer_id } = req.query;
        
        let query = `
            SELECT a.account_id, a.account_number, a.balance, a.status, a.opening_date,
                   a.last_transaction_date, c.first_name, c.last_name, c.email,
                   at.type_name as account_type
            FROM accounts a
            JOIN customers c ON a.customer_id = c.customer_id
            JOIN account_types at ON a.account_type_id = at.account_type_id
        `;
        
        const params = [];
        
        if (customer_id) {
            query += ' WHERE a.customer_id = ?';
            params.push(customer_id);
        }
        
        query += ' ORDER BY a.opening_date DESC';
        
        const accounts = await executeQuery(query, params);
        
        res.json(accounts);
    } catch (error) {
        console.error('Get accounts error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get account types
router.get('/account-types', authenticateToken, async (req, res) => {
    try {
        const accountTypes = await executeQuery('SELECT * FROM account_types ORDER BY type_name');
        res.json(accountTypes);
    } catch (error) {
        console.error('Get account types error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get account by ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const accountId = req.params.id;
        
        const accounts = await executeQuery(`
            SELECT a.account_id, a.account_number, a.balance, a.status, a.opening_date,
                   a.last_transaction_date, c.customer_id, c.first_name, c.last_name, c.email,
                   at.type_name as account_type, at.minimum_balance, at.interest_rate
            FROM accounts a
            JOIN customers c ON a.customer_id = c.customer_id
            JOIN account_types at ON a.account_type_id = at.account_type_id
            WHERE a.account_id = ?
        `, [accountId]);
        
        if (accounts.length === 0) {
            return res.status(404).json({ error: 'Account not found' });
        }
        
        // Get recent transactions
        const transactions = await executeQuery(`
            SELECT t.transaction_id, t.amount, t.description, t.transaction_date,
                   tt.type_name as transaction_type, t.balance_after
            FROM transactions t
            JOIN transaction_types tt ON t.transaction_type_id = tt.transaction_type_id
            WHERE t.account_id = ?
            ORDER BY t.transaction_date DESC
            LIMIT 10
        `, [accountId]);
        
        const account = accounts[0];
        account.recent_transactions = transactions;
        
        res.json(account);
    } catch (error) {
        console.error('Get account error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create new account
router.post('/', [
    authenticateToken,
    authorizeRole(['admin', 'banker']),
    body('customer_id').isInt().withMessage('Valid customer ID is required'),
    body('account_type_id').isInt().withMessage('Valid account type ID is required'),
    body('initial_deposit').optional().isFloat({ min: 0 }).withMessage('Initial deposit must be positive')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { customer_id, account_type_id, initial_deposit = 0 } = req.body;

        // Check if customer exists
        const customers = await executeQuery(
            'SELECT customer_id FROM customers WHERE customer_id = ?',
            [customer_id]
        );

        if (customers.length === 0) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        // Get account type details
        const accountTypes = await executeQuery(
            'SELECT type_name, minimum_balance FROM account_types WHERE account_type_id = ?',
            [account_type_id]
        );

        if (accountTypes.length === 0) {
            return res.status(404).json({ error: 'Account type not found' });
        }

        const accountType = accountTypes[0];

        // Check minimum balance requirement
        if (initial_deposit < accountType.minimum_balance) {
            return res.status(400).json({ 
                error: `Initial deposit must be at least ${accountType.minimum_balance}` 
            });
        }

        // Generate unique account number
        const accountNumber = generateAccountNumber();

        const connection = await require('../config/database').getConnection();
        
        try {
            await connection.beginTransaction();

            // Create account
            const accountResult = await connection.execute(`
                INSERT INTO accounts (account_number, customer_id, account_type_id, balance, opening_date)
                VALUES (?, ?, ?, ?, CURDATE())
            `, [accountNumber, customer_id, account_type_id, initial_deposit]);

            const accountId = accountResult[0].insertId;

            // Create initial deposit transaction if deposit > 0
            if (initial_deposit > 0) {
                const referenceNumber = generateReferenceNumber();
                
                await connection.execute(`
                    INSERT INTO transactions (account_id, transaction_type_id, amount, description, 
                                            transaction_date, reference_number, balance_after, created_by)
                    VALUES (?, 1, ?, 'Initial deposit', NOW(), ?, ?, ?)
                `, [accountId, initial_deposit, referenceNumber, initial_deposit, req.user.user_id]);
            }

            await connection.commit();

            res.status(201).json({
                message: 'Account created successfully',
                account_id: accountId,
                account_number: accountNumber
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('Create account error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update account status
router.patch('/:id/status', [
    authenticateToken,
    authorizeRole(['admin', 'banker']),
    body('status').isIn(['active', 'inactive', 'frozen', 'closed']).withMessage('Invalid status')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const accountId = req.params.id;
        const { status } = req.body;

        // Check if account exists
        const accounts = await executeQuery(
            'SELECT account_id, balance FROM accounts WHERE account_id = ?',
            [accountId]
        );

        if (accounts.length === 0) {
            return res.status(404).json({ error: 'Account not found' });
        }

        const account = accounts[0];

        // Cannot close account with positive balance
        if (status === 'closed' && account.balance > 0) {
            return res.status(400).json({ 
                error: 'Cannot close account with positive balance' 
            });
        }

        // Update account status
        await executeQuery(
            'UPDATE accounts SET status = ?, updated_at = NOW() WHERE account_id = ?',
            [status, accountId]
        );

        res.json({ message: 'Account status updated successfully' });

    } catch (error) {
        console.error('Update account status error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Helper function to generate account number
function generateAccountNumber() {
    const timestamp = Date.now().toString();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return 'ACC' + timestamp.slice(-6) + random;
}

// Helper function to generate reference number
function generateReferenceNumber() {
    const timestamp = Date.now().toString();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return 'REF' + timestamp.slice(-8) + random;
}

module.exports = router;
