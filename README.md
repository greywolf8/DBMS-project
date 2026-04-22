# Banking Account Management System

A comprehensive banking account management system built with Node.js, Express, and MySQL database. This system provides complete functionality for managing customers, accounts, transactions, and loans with role-based access control.

## Features

### Core Banking Operations
- **Customer Management**: Add, view, update, and delete customers
- **Account Management**: Create and manage different types of accounts (Savings, Checking, Fixed Deposit, Current)
- **Transaction Processing**: Handle deposits, withdrawals, and transfers with proper balance management
- **Loan Management**: Apply for, approve, and manage loans with payment tracking
- **User Authentication**: Secure login system with JWT tokens and role-based access

### Advanced Features
- **Role-Based Access Control**: Admin, Banker, and Teller roles with different permissions
- **Transaction History**: Complete audit trail of all financial transactions
- **Account Types**: Multiple account types with minimum balance requirements and interest rates
- **Loan Calculator**: Automatic EMI calculation for loan applications
- **Real-time Balance Updates**: Instant balance updates for all transactions
- **Database Constraints**: Foreign key relationships and data integrity

### Security Features
- Password hashing with bcrypt
- JWT token authentication
- Input validation and sanitization
- SQL injection prevention
- CORS protection
- Helmet security headers

## Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MySQL** - Database
- **JWT** - Authentication
- **bcryptjs** - Password hashing
- **express-validator** - Input validation

### Frontend
- **HTML5/CSS3/JavaScript** - Core technologies
- **Bootstrap 5** - UI framework
- **Font Awesome** - Icons
- **Vanilla JavaScript** - No frontend framework dependency

### Database
- **MySQL 8.0+** - Relational database
- **InnoDB** - Storage engine with ACID compliance

## Installation and Setup

### Prerequisites
- Node.js 14.0 or higher
- MySQL 8.0 or higher
- npm or yarn package manager

### Step 1: Clone the Repository
```bash
git clone <repository-url>
cd banking-management-system
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Database Setup

1. **Create MySQL Database**
   ```sql
   CREATE DATABASE banking_system;
   ```

2. **Import Database Schema**
   ```bash
   mysql -u root -p banking_system < database/schema.sql
   ```

   Or run the schema directly:
   ```sql
   mysql -u root -p banking_system
   source database/schema.sql;
   ```

### Step 4: Environment Configuration

1. **Copy Environment Template**
   ```bash
   cp .env.example .env
   ```

2. **Edit `.env` file** with your database credentials:
   ```env
   # Database Configuration
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=banking_system
   DB_PORT=3306

   # JWT Configuration
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRES_IN=24h

   # Server Configuration
   PORT=3000
   NODE_ENV=development
   ```

### Step 5: Start the Application

**Development Mode:**
```bash
npm run dev
```

**Production Mode:**
```bash
npm start
```

The application will be available at `http://localhost:3000`

## Default Login Credentials

- **Username**: `admin`
- **Password**: `admin123`

## Database Schema

### Tables Overview

1. **customers** - Customer information and personal details
2. **users** - System users with role-based access
3. **account_types** - Different types of bank accounts
4. **accounts** - Customer accounts with balance tracking
5. **transaction_types** - Types of transactions (deposit, withdrawal, etc.)
6. **transactions** - All financial transactions with audit trail
7. **loans** - Loan applications and management
8. **loan_payments** - Loan payment history

### Key Relationships
- Customers can have multiple accounts
- Each account belongs to exactly one customer
- Each transaction belongs to exactly one account
- Loans are linked to both customers and accounts

## API Documentation

### Authentication Endpoints

#### POST /api/auth/login
Login to the system
```json
{
  "username": "admin",
  "password": "admin123"
}
```

#### POST /api/auth/register
Create new user (Admin only)
```json
{
  "username": "newuser",
  "password": "password123",
  "email": "user@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "role": "banker"
}
```

### Customer Endpoints

#### GET /api/customers
Get all customers

#### GET /api/customers/:id
Get customer by ID

#### POST /api/customers
Create new customer
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "email": "john.doe@example.com",
  "phone": "1234567890",
  "date_of_birth": "1990-01-01",
  "address": "123 Main St",
  "city": "New York",
  "state": "NY",
  "postal_code": "10001",
  "country": "USA"
}
```

### Account Endpoints

#### GET /api/accounts
Get all accounts

#### GET /api/accounts/:id
Get account by ID with recent transactions

#### POST /api/accounts
Create new account
```json
{
  "customer_id": 1,
  "account_type_id": 1,
  "initial_deposit": 1000.00
}
```

#### PATCH /api/accounts/:id/status
Update account status
```json
{
  "status": "active"
}
```

### Transaction Endpoints

#### GET /api/transactions
Get all transactions with optional filters

#### POST /api/transactions/deposit
Process deposit
```json
{
  "account_id": 1,
  "amount": 500.00,
  "description": "Cash deposit"
}
```

#### POST /api/transactions/withdrawal
Process withdrawal
```json
{
  "account_id": 1,
  "amount": 200.00,
  "description": "ATM withdrawal"
}
```

#### POST /api/transactions/transfer
Process transfer
```json
{
  "from_account_id": 1,
  "to_account_id": 2,
  "amount": 300.00,
  "description": "Transfer to savings"
}
```

### Loan Endpoints

#### GET /api/loans
Get all loans

#### POST /api/loans/apply
Apply for new loan
```json
{
  "customer_id": 1,
  "account_id": 1,
  "loan_amount": 10000.00,
  "loan_term_months": 24,
  "interest_rate": 0.085
}
```

#### PATCH /api/loans/:id/approve
Approve loan (Admin/Banker only)

#### POST /api/loans/:id/payment
Make loan payment
```json
{
  "payment_amount": 500.00,
  "payment_date": "2024-01-15"
}
```

## User Roles and Permissions

### Admin
- Full system access
- User management
- Customer management
- Account management
- Transaction processing
- Loan approval
- System configuration

### Banker
- Customer management
- Account management
- Transaction processing
- Loan approval
- View reports

### Teller
- Transaction processing
- Basic account operations
- Customer lookup

## Security Considerations

1. **Authentication**: JWT tokens with expiration
2. **Authorization**: Role-based access control
3. **Password Security**: bcrypt hashing
4. **Input Validation**: Comprehensive validation on all inputs
5. **SQL Injection Prevention**: Parameterized queries
6. **CORS**: Configured for secure cross-origin requests
7. **Security Headers**: Helmet middleware for additional security

## Development

### Project Structure
```
banking-management-system/
|-- config/
|   |-- database.js          # Database configuration
|-- middleware/
|   |-- auth.js              # Authentication middleware
|-- routes/
|   |-- auth.js              # Authentication routes
|   |-- customers.js         # Customer management
|   |-- accounts.js          # Account management
|   |-- transactions.js      # Transaction processing
|   |-- loans.js             # Loan management
|-- public/
|   |-- css/
|   |   |-- style.css        # Custom styles
|   |-- js/
|   |   |-- app.js           # Frontend application
|   |-- index.html           # Main frontend page
|-- database/
|   |-- schema.sql           # Database schema
|-- .env                     # Environment variables
|-- package.json             # Dependencies
|-- server.js                # Main server file
|-- README.md               # Documentation
```

### Adding New Features

1. **Database Changes**: Update `database/schema.sql`
2. **Backend Routes**: Add new route files in `routes/` directory
3. **Frontend**: Update `public/js/app.js` and `public/index.html`
4. **Middleware**: Add authentication/authorization as needed

## Testing

### Manual Testing
1. Login with default credentials
2. Create a new customer
3. Create an account for the customer
4. Process deposit and withdrawal transactions
5. Apply for and approve a loan
6. Make loan payments

### API Testing
Use tools like Postman or curl to test API endpoints:
```bash
# Test health endpoint
curl http://localhost:3000/health

# Test login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

## Deployment

### Production Setup
1. Set `NODE_ENV=production` in environment
2. Use a process manager like PM2
3. Configure HTTPS
4. Set up database backups
5. Configure monitoring and logging

### PM2 Setup
```bash
npm install -g pm2
pm2 start server.js --name "banking-system"
pm2 startup
pm2 save
```

## Troubleshooting

### Common Issues

1. **Database Connection Error**
   - Check MySQL service is running
   - Verify database credentials in `.env`
   - Ensure database exists

2. **Login Issues**
   - Verify default user exists in database
   - Check password hashing
   - Verify JWT secret is set

3. **Transaction Errors**
   - Check account status (must be 'active')
   - Verify sufficient balance
   - Check minimum balance requirements

4. **Permission Errors**
   - Verify user role
   - Check JWT token validity
   - Ensure proper authentication headers

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please create an issue in the repository or contact the development team.

---

**Note**: This is a demonstration project for educational purposes. For production use, additional security measures and testing should be implemented.
