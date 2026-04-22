#!/bin/bash

echo "Setting up MySQL database for Banking System..."

# Try different MySQL password configurations
echo "Attempting to create database..."

# Try without password first
mysql -u root --execute="CREATE DATABASE IF NOT EXISTS banking_system;" 2>/dev/null
if [ $? -eq 0 ]; then
    echo "Database created successfully (no password)"
    echo "Setting up database schema..."
    mysql -u root banking_system < database/schema.sql
    echo "Database schema imported successfully"
    
    # Update .env file with no password
    sed -i.bak 's/DB_PASSWORD=.*/DB_PASSWORD=/' .env
    echo "Updated .env file with no password"
    exit 0
fi

# Try with common password 'root'
mysql -u root --password='root' --execute="CREATE DATABASE IF NOT EXISTS banking_system;" 2>/dev/null
if [ $? -eq 0 ]; then
    echo "Database created successfully (password: root)"
    echo "Setting up database schema..."
    mysql -u root --password='root' banking_system < database/schema.sql
    echo "Database schema imported successfully"
    
    # Update .env file with password
    sed -i.bak 's/DB_PASSWORD=.*/DB_PASSWORD=root/' .env
    echo "Updated .env file with password 'root'"
    exit 0
fi

# Try with common password 'password'
mysql -u root --password='password' --execute="CREATE DATABASE IF NOT EXISTS banking_system;" 2>/dev/null
if [ $? -eq 0 ]; then
    echo "Database created successfully (password: password)"
    echo "Setting up database schema..."
    mysql -u root --password='password' banking_system < database/schema.sql
    echo "Database schema imported successfully"
    
    # Update .env file with password
    sed -i.bak 's/DB_PASSWORD=.*/DB_PASSWORD=password/' .env
    echo "Updated .env file with password 'password'"
    exit 0
fi

echo "Could not connect to MySQL with common passwords."
echo "Please set up MySQL manually:"
echo "1. Start MySQL service"
echo "2. Set root password or enable passwordless access"
echo "3. Run: mysql -u root -p -e 'CREATE DATABASE banking_system;'"
echo "4. Run: mysql -u root -p banking_system < database/schema.sql"
