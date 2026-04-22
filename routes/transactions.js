const express = require('express');
const { body, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const router = express.Router();

// Get all transactions
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { account_id, start_date, end_date, limit = 50 } = req.query;
        
        let query = `
            SELECT t.transaction_id, t.amount, t.description, t.transaction_date,
                   t.reference_number, t.balance_after,
                   a.account_number, c.first_name, c.last_name,
                   tt.type_name as transaction_type
            FROM transactions t
            JOIN accounts a ON t.account_id = a.account_id
            JOIN customers c ON a.customer_id = c.customer_id
            JOIN transaction_types tt ON t.transaction_type_id = tt.transaction_type_id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (account_id) {
            query += ' AND t.account_id = ?';
            params.push(account_id);
        }
        
        if (start_date) {
            query += ' AND t.transaction_date >= ?';
            params.push(start_date);
        }
        
        if (end_date) {
            query += ' AND t.transaction_date <= ?';
            params.push(end_date);
        }
        
        query += ' ORDER BY t.transaction_date DESC LIMIT ' + parseInt(limit);
        
        const transactions = await executeQuery(query, params);
        
        res.json(transactions);
    } catch (error) {
        console.error('Get transactions error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get transaction by ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const transactionId = req.params.id;
        
        const transactions = await executeQuery(`
            SELECT t.transaction_id, t.amount, t.description, t.transaction_date,
                   t.reference_number, t.balance_after,
                   a.account_id, a.account_number, c.first_name, c.last_name,
                   tt.type_name as transaction_type
            FROM transactions t
            JOIN accounts a ON t.account_id = a.account_id
            JOIN customers c ON a.customer_id = c.customer_id
            JOIN transaction_types tt ON t.transaction_type_id = tt.transaction_type_id
            WHERE t.transaction_id = ?
        `, [transactionId]);
        
        if (transactions.length === 0) {
            return res.status(404).json({ error: 'Transaction not found' });
        }
        
        res.json(transactions[0]);
    } catch (error) {
        console.error('Get transaction error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create deposit transaction
router.post('/deposit', [
    authenticateToken,
    authorizeRole(['admin', 'banker', 'teller']),
    body('account_id').isInt().withMessage('Valid account ID is required'),
    body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
    body('description').optional().isLength({ max: 255 }).withMessage('Description too long')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { account_id, amount, description = 'Cash deposit' } = req.body;

        const connection = await require('../config/database').getConnection();
        
        try {
            await connection.beginTransaction();

            // Check if account exists and is active
            const accounts = await connection.execute(
                'SELECT account_id, balance, status FROM accounts WHERE account_id = ? FOR UPDATE',
                [account_id]
            );

            if (accounts[0].length === 0) {
                await connection.rollback();
                return res.status(404).json({ error: 'Account not found' });
            }

            const account = accounts[0][0];

            if (account.status !== 'active') {
                await connection.rollback();
                return res.status(400).json({ error: 'Account is not active' });
            }

            // Calculate new balance
            const newBalance = parseFloat(account.balance) + parseFloat(amount);

            // Update account balance
            await connection.execute(
                'UPDATE accounts SET balance = ?, last_transaction_date = NOW() WHERE account_id = ?',
                [newBalance, account_id]
            );

            // Create transaction record
            const referenceNumber = generateReferenceNumber();
            
            await connection.execute(`
                INSERT INTO transactions (account_id, transaction_type_id, amount, description, 
                                        transaction_date, reference_number, balance_after, created_by)
                VALUES (?, 1, ?, ?, NOW(), ?, ?, ?)
            `, [account_id, amount, description, referenceNumber, newBalance, req.user.user_id]);

            await connection.commit();

            res.status(201).json({
                message: 'Deposit successful',
                amount: parseFloat(amount),
                new_balance: newBalance,
                reference_number: referenceNumber
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('Deposit error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create withdrawal transaction
router.post('/withdrawal', [
    authenticateToken,
    authorizeRole(['admin', 'banker', 'teller']),
    body('account_id').isInt().withMessage('Valid account ID is required'),
    body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
    body('description').optional().isLength({ max: 255 }).withMessage('Description too long')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { account_id, amount, description = 'Cash withdrawal' } = req.body;

        const connection = await require('../config/database').getConnection();
        
        try {
            await connection.beginTransaction();

            // Check if account exists and is active
            const accounts = await connection.execute(`
                SELECT a.account_id, a.balance, a.status, at.minimum_balance
                FROM accounts a
                JOIN account_types at ON a.account_type_id = at.account_type_id
                WHERE a.account_id = ? FOR UPDATE
            `, [account_id]);

            if (accounts[0].length === 0) {
                await connection.rollback();
                return res.status(404).json({ error: 'Account not found' });
            }

            const account = accounts[0][0];

            if (account.status !== 'active') {
                await connection.rollback();
                return res.status(400).json({ error: 'Account is not active' });
            }

            // Check sufficient balance
            const newBalance = parseFloat(account.balance) - parseFloat(amount);
            
            if (newBalance < parseFloat(account.minimum_balance)) {
                await connection.rollback();
                return res.status(400).json({ 
                    error: `Insufficient balance. Minimum balance required: ${account.minimum_balance}` 
                });
            }

            // Update account balance
            await connection.execute(
                'UPDATE accounts SET balance = ?, last_transaction_date = NOW() WHERE account_id = ?',
                [newBalance, account_id]
            );

            // Create transaction record
            const referenceNumber = generateReferenceNumber();
            
            await connection.execute(`
                INSERT INTO transactions (account_id, transaction_type_id, amount, description, 
                                        transaction_date, reference_number, balance_after, created_by)
                VALUES (?, 2, ?, ?, NOW(), ?, ?, ?)
            `, [account_id, amount, description, referenceNumber, newBalance, req.user.user_id]);

            await connection.commit();

            res.status(201).json({
                message: 'Withdrawal successful',
                amount: parseFloat(amount),
                new_balance: newBalance,
                reference_number: referenceNumber
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('Withdrawal error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create transfer transaction
router.post('/transfer', [
    authenticateToken,
    authorizeRole(['admin', 'banker', 'teller']),
    body('from_account_id').isInt().withMessage('Valid from account ID is required'),
    body('to_account_id').isInt().withMessage('Valid to account ID is required'),
    body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
    body('description').optional().isLength({ max: 255 }).withMessage('Description too long')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { from_account_id, to_account_id, amount, description = 'Account transfer' } = req.body;

        if (from_account_id === to_account_id) {
            return res.status(400).json({ error: 'Cannot transfer to same account' });
        }

        const connection = await require('../config/database').getConnection();
        
        try {
            await connection.beginTransaction();

            // Check both accounts
            const accounts = await connection.execute(`
                SELECT a.account_id, a.balance, a.status, at.minimum_balance
                FROM accounts a
                JOIN account_types at ON a.account_type_id = at.account_type_id
                WHERE a.account_id IN (?, ?)
                FOR UPDATE
            `, [from_account_id, to_account_id]);

            if (accounts[0].length !== 2) {
                await connection.rollback();
                return res.status(404).json({ error: 'One or both accounts not found' });
            }

            const fromAccount = accounts[0].find(acc => acc.account_id === parseInt(from_account_id));
            const toAccount = accounts[0].find(acc => acc.account_id === parseInt(to_account_id));

            if (fromAccount.status !== 'active' || toAccount.status !== 'active') {
                await connection.rollback();
                return res.status(400).json({ error: 'One or both accounts are not active' });
            }

            // Check sufficient balance in from account
            const newFromBalance = parseFloat(fromAccount.balance) - parseFloat(amount);
            
            if (newFromBalance < parseFloat(fromAccount.minimum_balance)) {
                await connection.rollback();
                return res.status(400).json({ 
                    error: `Insufficient balance. Minimum balance required: ${fromAccount.minimum_balance}` 
                });
            }

            const newToBalance = parseFloat(toAccount.balance) + parseFloat(amount);

            // Update both account balances
            await connection.execute(
                'UPDATE accounts SET balance = ?, last_transaction_date = NOW() WHERE account_id = ?',
                [newFromBalance, from_account_id]
            );

            await connection.execute(
                'UPDATE accounts SET balance = ?, last_transaction_date = NOW() WHERE account_id = ?',
                [newToBalance, to_account_id]
            );

            // Create transaction records
            const referenceNumber = generateReferenceNumber();
            
            // Debit from account
            await connection.execute(`
                INSERT INTO transactions (account_id, transaction_type_id, amount, description, 
                                        transaction_date, reference_number, balance_after, created_by)
                VALUES (?, 3, ?, ?, NOW(), ?, ?, ?)
            `, [from_account_id, amount, description + ' (DEBIT)', referenceNumber, newFromBalance, req.user.user_id]);

            // Credit to account
            await connection.execute(`
                INSERT INTO transactions (account_id, transaction_type_id, amount, description, 
                                        transaction_date, reference_number, balance_after, created_by)
                VALUES (?, 3, ?, ?, NOW(), ?, ?, ?)
            `, [to_account_id, amount, description + ' (CREDIT)', referenceNumber, newToBalance, req.user.user_id]);

            await connection.commit();

            res.status(201).json({
                message: 'Transfer successful',
                amount: parseFloat(amount),
                from_account_balance: newFromBalance,
                to_account_balance: newToBalance,
                reference_number: referenceNumber
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('Transfer error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Helper function to generate reference number
function generateReferenceNumber() {
    const timestamp = Date.now().toString();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return 'REF' + timestamp.slice(-8) + random;
}

module.exports = router;
