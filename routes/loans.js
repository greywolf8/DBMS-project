const express = require('express');
const { body, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const router = express.Router();

// Get all loans
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { status, customer_id } = req.query;
        
        let query = `
            SELECT l.loan_id, l.loan_amount, l.interest_rate, l.loan_term_months,
                   l.monthly_payment, l.start_date, l.end_date, l.status, l.remaining_balance,
                   c.customer_id, c.first_name, c.last_name, c.email,
                   a.account_number
            FROM loans l
            JOIN customers c ON l.customer_id = c.customer_id
            JOIN accounts a ON l.account_id = a.account_id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (status) {
            query += ' AND l.status = ?';
            params.push(status);
        }
        
        if (customer_id) {
            query += ' AND l.customer_id = ?';
            params.push(customer_id);
        }
        
        query += ' ORDER BY l.created_at DESC';
        
        const loans = await executeQuery(query, params);
        
        res.json(loans);
    } catch (error) {
        console.error('Get loans error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get loan by ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const loanId = req.params.id;
        
        const loans = await executeQuery(`
            SELECT l.loan_id, l.loan_amount, l.interest_rate, l.loan_term_months,
                   l.monthly_payment, l.start_date, l.end_date, l.status, l.remaining_balance,
                   c.customer_id, c.first_name, c.last_name, c.email,
                   a.account_number
            FROM loans l
            JOIN customers c ON l.customer_id = c.customer_id
            JOIN accounts a ON l.account_id = a.account_id
            WHERE l.loan_id = ?
        `, [loanId]);
        
        if (loans.length === 0) {
            return res.status(404).json({ error: 'Loan not found' });
        }
        
        // Get payment history
        const payments = await executeQuery(`
            SELECT payment_id, payment_amount, payment_date, principal_amount, 
                   interest_amount, remaining_balance, created_at
            FROM loan_payments
            WHERE loan_id = ?
            ORDER BY payment_date DESC
        `, [loanId]);
        
        const loan = loans[0];
        loan.payment_history = payments;
        
        res.json(loan);
    } catch (error) {
        console.error('Get loan error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create new loan application
router.post('/apply', [
    authenticateToken,
    authorizeRole(['admin', 'banker']),
    body('customer_id').isInt().withMessage('Valid customer ID is required'),
    body('account_id').isInt().withMessage('Valid account ID is required'),
    body('loan_amount').isFloat({ min: 100 }).withMessage('Loan amount must be at least 100'),
    body('loan_term_months').isInt({ min: 1, max: 360 }).withMessage('Loan term must be between 1-360 months'),
    body('interest_rate').isFloat({ min: 0.01, max: 0.3 }).withMessage('Interest rate must be between 1%-30%')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { customer_id, account_id, loan_amount, loan_term_months, interest_rate } = req.body;

        // Check if customer and account exist
        const customers = await executeQuery(
            'SELECT customer_id FROM customers WHERE customer_id = ?',
            [customer_id]
        );

        if (customers.length === 0) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        const accounts = await executeQuery(
            'SELECT account_id, customer_id FROM accounts WHERE account_id = ?',
            [account_id]
        );

        if (accounts.length === 0) {
            return res.status(404).json({ error: 'Account not found' });
        }

        if (accounts[0].customer_id !== parseInt(customer_id)) {
            return res.status(400).json({ error: 'Account does not belong to customer' });
        }

        // Calculate monthly payment using simple interest formula
        const monthlyInterestRate = parseFloat(interest_rate) / 12;
        const numPayments = parseInt(loan_term_months);
        const principal = parseFloat(loan_amount);
        
        // EMI formula: P * r * (1 + r)^n / ((1 + r)^n - 1)
        const monthlyPayment = principal * monthlyInterestRate * 
            Math.pow(1 + monthlyInterestRate, numPayments) / 
            (Math.pow(1 + monthlyInterestRate, numPayments) - 1);

        // Calculate end date
        const startDate = new Date();
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + numPayments);

        // Create loan application
        const result = await executeQuery(`
            INSERT INTO loans (customer_id, account_id, loan_amount, interest_rate, 
                             loan_term_months, monthly_payment, start_date, end_date, 
                             status, remaining_balance)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
        `, [customer_id, account_id, loan_amount, interest_rate, loan_term_months, 
            monthlyPayment.toFixed(2), startDate.toISOString().split('T')[0], 
            endDate.toISOString().split('T')[0], loan_amount]);

        res.status(201).json({
            message: 'Loan application submitted successfully',
            loan_id: result.insertId,
            monthly_payment: monthlyPayment.toFixed(2)
        });

    } catch (error) {
        console.error('Create loan error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Approve loan
router.patch('/:id/approve', [
    authenticateToken,
    authorizeRole(['admin', 'banker'])
], async (req, res) => {
    try {
        const loanId = req.params.id;

        const connection = await require('../config/database').getConnection();
        
        try {
            await connection.beginTransaction();

            // Get loan details
            const loans = await connection.execute(
                'SELECT loan_id, account_id, loan_amount, status FROM loans WHERE loan_id = ? FOR UPDATE',
                [loanId]
            );

            if (loans[0].length === 0) {
                await connection.rollback();
                return res.status(404).json({ error: 'Loan not found' });
            }

            const loan = loans[0][0];

            if (loan.status !== 'pending') {
                await connection.rollback();
                return res.status(400).json({ error: 'Loan is not in pending status' });
            }

            // Update loan status to active
            await connection.execute(
                'UPDATE loans SET status = "active" WHERE loan_id = ?',
                [loanId]
            );

            // Credit loan amount to account
            await connection.execute(
                'UPDATE accounts SET balance = balance + ?, last_transaction_date = NOW() WHERE account_id = ?',
                [loan.loan_amount, loan.account_id]
            );

            // Create transaction record for loan disbursement
            const referenceNumber = generateReferenceNumber();
            
            await connection.execute(`
                INSERT INTO transactions (account_id, transaction_type_id, amount, description, 
                                        transaction_date, reference_number, balance_after, created_by)
                VALUES (?, 6, ?, 'Loan disbursement', NOW(), ?, 
                        (SELECT balance FROM accounts WHERE account_id = ?), ?)
            `, [loan.account_id, loan.loan_amount, referenceNumber, loan.account_id, req.user.user_id]);

            await connection.commit();

            res.json({ message: 'Loan approved and disbursed successfully' });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('Approve loan error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Make loan payment
router.post('/:id/payment', [
    authenticateToken,
    authorizeRole(['admin', 'banker', 'teller']),
    body('payment_amount').isFloat({ min: 0.01 }).withMessage('Payment amount must be positive'),
    body('payment_date').optional().isISO8601().withMessage('Invalid payment date format')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const loanId = req.params.id;
        const { payment_amount, payment_date } = req.body;

        const connection = await require('../config/database').getConnection();
        
        try {
            await connection.beginTransaction();

            // Get loan details
            const loans = await connection.execute(
                'SELECT loan_id, account_id, loan_amount, interest_rate, remaining_balance, status FROM loans WHERE loan_id = ? FOR UPDATE',
                [loanId]
            );

            if (loans[0].length === 0) {
                await connection.rollback();
                return res.status(404).json({ error: 'Loan not found' });
            }

            const loan = loans[0][0];

            if (loan.status !== 'active') {
                await connection.rollback();
                return res.status(400).json({ error: 'Loan is not active' });
            }

            const paymentAmount = parseFloat(payment_amount);
            
            if (paymentAmount > parseFloat(loan.remaining_balance)) {
                await connection.rollback();
                return res.status(400).json({ error: 'Payment amount exceeds remaining balance' });
            }

            // Calculate interest and principal portions
            const monthlyInterestRate = parseFloat(loan.interest_rate) / 12;
            const interestAmount = parseFloat(loan.remaining_balance) * monthlyInterestRate;
            const principalAmount = Math.max(0, paymentAmount - interestAmount);

            if (principalAmount <= 0 && paymentAmount < interestAmount) {
                await connection.rollback();
                return res.status(400).json({ error: 'Payment amount is less than interest due' });
            }

            const newRemainingBalance = parseFloat(loan.remaining_balance) - principalAmount;

            // Update loan remaining balance
            await connection.execute(
                'UPDATE loans SET remaining_balance = ? WHERE loan_id = ?',
                [newRemainingBalance, loanId]
            );

            // Check if loan is fully paid
            if (newRemainingBalance <= 0) {
                await connection.execute(
                    'UPDATE loans SET status = "paid_off" WHERE loan_id = ?',
                    [loanId]
                );
            }

            // Create payment record
            await connection.execute(`
                INSERT INTO loan_payments (loan_id, payment_amount, payment_date, 
                                         principal_amount, interest_amount, remaining_balance)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [loanId, paymentAmount, payment_date || new Date().toISOString().split('T')[0], 
                principalAmount, interestAmount, newRemainingBalance]);

            await connection.commit();

            res.status(201).json({
                message: 'Payment processed successfully',
                payment_amount: paymentAmount,
                principal_amount: principalAmount,
                interest_amount: interestAmount,
                remaining_balance: newRemainingBalance,
                loan_status: newRemainingBalance <= 0 ? 'paid_off' : 'active'
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error) {
        console.error('Loan payment error:', error);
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
