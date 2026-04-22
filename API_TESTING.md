# API Testing Guide

This document provides examples for testing the Banking Management System API endpoints using curl commands.

## Authentication

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

### Register New User (Admin only)
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "username": "banker1",
    "password": "password123",
    "email": "banker1@bank.com",
    "first_name": "Jane",
    "last_name": "Smith",
    "role": "banker"
  }'
```

## Customer Management

### Get All Customers
```bash
curl -X GET http://localhost:3000/api/customers \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Get Customer by ID
```bash
curl -X GET http://localhost:3000/api/customers/1 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Create New Customer
```bash
curl -X POST http://localhost:3000/api/customers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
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
  }'
```

### Update Customer
```bash
curl -X PUT http://localhost:3000/api/customers/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "phone": "9876543210",
    "city": "Los Angeles"
  }'
```

## Account Management

### Get All Accounts
```bash
curl -X GET http://localhost:3000/api/accounts \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Get Account by ID
```bash
curl -X GET http://localhost:3000/api/accounts/1 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Create New Account
```bash
curl -X POST http://localhost:3000/api/accounts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "customer_id": 1,
    "account_type_id": 1,
    "initial_deposit": 1000.00
  }'
```

### Update Account Status
```bash
curl -X PATCH http://localhost:3000/api/accounts/1/status \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "status": "active"
  }'
```

## Transaction Management

### Get All Transactions
```bash
curl -X GET http://localhost:3000/api/transactions \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Get Transactions with Filters
```bash
curl -X GET "http://localhost:3000/api/transactions?account_id=1&start_date=2024-01-01&end_date=2024-12-31" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Deposit Transaction
```bash
curl -X POST http://localhost:3000/api/transactions/deposit \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "account_id": 1,
    "amount": 500.00,
    "description": "Cash deposit"
  }'
```

### Withdrawal Transaction
```bash
curl -X POST http://localhost:3000/api/transactions/withdrawal \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "account_id": 1,
    "amount": 200.00,
    "description": "ATM withdrawal"
  }'
```

### Transfer Transaction
```bash
curl -X POST http://localhost:3000/api/transactions/transfer \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "from_account_id": 1,
    "to_account_id": 2,
    "amount": 300.00,
    "description": "Transfer to savings"
  }'
```

## Loan Management

### Get All Loans
```bash
curl -X GET http://localhost:3000/api/loans \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Get Loans by Status
```bash
curl -X GET "http://localhost:3000/api/loans?status=pending" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Apply for Loan
```bash
curl -X POST http://localhost:3000/api/loans/apply \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "customer_id": 1,
    "account_id": 1,
    "loan_amount": 10000.00,
    "loan_term_months": 24,
    "interest_rate": 0.085
  }'
```

### Approve Loan
```bash
curl -X PATCH http://localhost:3000/api/loans/1/approve \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Make Loan Payment
```bash
curl -X POST http://localhost:3000/api/loans/1/payment \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "payment_amount": 500.00,
    "payment_date": "2024-01-15"
  }'
```

## Health Check

### System Health
```bash
curl -X GET http://localhost:3000/health
```

## Testing Workflow

### 1. Complete Banking Workflow Test

```bash
# Step 1: Login and get token
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | \
  grep -o '"token":"[^"]*"' | cut -d'"' -f4)

# Step 2: Create a customer
CUSTOMER_ID=$(curl -s -X POST http://localhost:3000/api/customers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "first_name": "Test",
    "last_name": "User",
    "email": "test@example.com",
    "date_of_birth": "1985-05-15"
  }' | grep -o '"customer_id":[0-9]*' | cut -d':' -f2)

# Step 3: Create an account
ACCOUNT_ID=$(curl -s -X POST http://localhost:3000/api/accounts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"customer_id\": $CUSTOMER_ID, \"account_type_id\": 1, \"initial_deposit\": 1000}" | \
  grep -o '"account_id":[0-9]*' | cut -d':' -f2)

# Step 4: Make a deposit
curl -s -X POST http://localhost:3000/api/transactions/deposit \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"account_id\": $ACCOUNT_ID, \"amount\": 500, \"description\": \"Test deposit\"}"

# Step 5: Make a withdrawal
curl -s -X POST http://localhost:3000/api/transactions/withdrawal \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"account_id\": $ACCOUNT_ID, \"amount\": 200, \"description\": \"Test withdrawal\"}"

# Step 6: Apply for a loan
LOAN_ID=$(curl -s -X POST http://localhost:3000/api/loans/apply \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"customer_id\": $CUSTOMER_ID, \"account_id\": $ACCOUNT_ID, \"loan_amount\": 5000, \"loan_term_months\": 12, \"interest_rate\": 0.07}" | \
  grep -o '"loan_id":[0-9]*' | cut -d':' -f2)

# Step 7: Approve the loan
curl -s -X PATCH http://localhost:3000/api/loans/$LOAN_ID/approve \
  -H "Authorization: Bearer $TOKEN"

echo "Complete workflow test finished!"
```

## Error Handling

### Common Error Responses

#### 401 Unauthorized
```json
{
  "error": "Access token required"
}
```

#### 403 Forbidden
```json
{
  "error": "Insufficient permissions"
}
```

#### 404 Not Found
```json
{
  "error": "Customer not found"
}
```

#### 400 Bad Request
```json
{
  "error": "Insufficient balance. Minimum balance required: 100.00"
}
```

#### 500 Internal Server Error
```json
{
  "error": "Internal server error"
}
```

## Postman Collection

You can import the following JSON as a Postman collection:

```json
{
  "info": {
    "name": "Banking Management System API",
    "description": "API collection for testing the banking system"
  },
  "variable": [
    {
      "key": "baseUrl",
      "value": "http://localhost:3000"
    },
    {
      "key": "token",
      "value": ""
    }
  ],
  "item": [
    {
      "name": "Auth",
      "item": [
        {
          "name": "Login",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\"username\":\"admin\",\"password\":\"admin123\"}"
            },
            "url": "{{baseUrl}}/api/auth/login"
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "if (pm.response.code === 200) {",
                  "    const response = pm.response.json();",
                  "    pm.collectionVariables.set('token', response.token);",
                  "}"
                ]
              }
            }
          ]
        }
      ]
    }
  ]
}
```

## Tips for Testing

1. **Always include the JWT token** in the Authorization header for protected endpoints
2. **Test error scenarios** - try invalid data, insufficient funds, etc.
3. **Check database state** after operations to verify data integrity
4. **Use the health endpoint** to verify the API is running
5. **Test role-based access** by logging in with different user roles
6. **Verify transaction consistency** - deposits should increase balance, withdrawals should decrease
7. **Test edge cases** - zero amounts, negative amounts, maximum limits
