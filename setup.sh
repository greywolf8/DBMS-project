#!/bin/bash

# Banking Management System Setup Script
# This script helps set up the banking system with MySQL database

echo "=========================================="
echo "Banking Management System Setup"
echo "=========================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_success() {
    echo -e "${GREEN}SUCCESS: $1${NC}"
}

print_error() {
    echo -e "${RED}ERROR: $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}WARNING: $1${NC}"
}

# Check if Node.js is installed
check_nodejs() {
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        print_success "Node.js is installed (version: $NODE_VERSION)"
    else
        print_error "Node.js is not installed. Please install Node.js 14.0 or higher."
        echo "Visit: https://nodejs.org/"
        exit 1
    fi
}

# Check if npm is installed
check_npm() {
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        print_success "npm is installed (version: $NPM_VERSION)"
    else
        print_error "npm is not installed. Please install npm."
        exit 1
    fi
}

# Check if MySQL is installed and running
check_mysql() {
    if command -v mysql &> /dev/null; then
        print_success "MySQL is installed"
        
        # Check if MySQL service is running
        if pgrep mysqld > /dev/null; then
            print_success "MySQL service is running"
        else
            print_warning "MySQL service is not running. Please start MySQL service."
            echo "On macOS: brew services start mysql"
            echo "On Ubuntu: sudo systemctl start mysql"
            echo "On Windows: Start MySQL service from Services"
            read -p "Press Enter to continue after starting MySQL..."
        fi
    else
        print_error "MySQL is not installed. Please install MySQL 8.0 or higher."
        echo "Visit: https://dev.mysql.com/downloads/mysql/"
        exit 1
    fi
}

# Install Node.js dependencies
install_dependencies() {
    echo "Installing Node.js dependencies..."
    if npm install; then
        print_success "Dependencies installed successfully"
    else
        print_error "Failed to install dependencies"
        exit 1
    fi
}

# Setup MySQL database
setup_database() {
    echo "Setting up MySQL database..."
    
    # Get MySQL credentials
    echo "Please enter your MySQL credentials:"
    read -p "MySQL username (default: root): " DB_USER
    DB_USER=${DB_USER:-root}
    read -s -p "MySQL password: " DB_PASSWORD
    echo
    
    # Test MySQL connection
    if mysql -u"$DB_USER" -p"$DB_PASSWORD" -e "SELECT 1;" &> /dev/null; then
        print_success "MySQL connection successful"
    else
        print_error "Failed to connect to MySQL. Please check your credentials."
        exit 1
    fi
    
    # Create database and import schema
    echo "Creating database and importing schema..."
    
    # Create database if it doesn't exist
    mysql -u"$DB_USER" -p"$DB_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS banking_system;"
    
    # Import schema
    if mysql -u"$DB_USER" -p"$DB_PASSWORD" banking_system < database/schema.sql; then
        print_success "Database setup completed successfully"
    else
        print_error "Failed to import database schema"
        exit 1
    fi
    
    # Update .env file with database credentials
    update_env_file "$DB_USER" "$DB_PASSWORD"
}

# Update .env file
update_env_file() {
    local DB_USER=$1
    local DB_PASSWORD=$2
    
    echo "Updating .env file..."
    
    # Create .env file if it doesn't exist
    if [ ! -f .env ]; then
        cp .env.example .env 2>/dev/null || cat > .env << EOF
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=banking_system
DB_PORT=3306

# JWT Configuration
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=24h

# Server Configuration
PORT=3000
NODE_ENV=development
EOF
    fi
    
    # Update database credentials
    sed -i.bak "s/DB_USER=.*/DB_USER=$DB_USER/" .env
    sed -i.bak "s/DB_PASSWORD=.*/DB_PASSWORD=$DB_PASSWORD/" .env
    
    # Generate random JWT secret
    JWT_SECRET=$(openssl rand -base64 32 2>/dev/null || date +%s | sha256sum | base64 | head -c 32)
    sed -i.bak "s/JWT_SECRET=.*/JWT_SECRET=$JWT_SECRET/" .env
    
    # Remove backup file
    rm -f .env.bak
    
    print_success ".env file updated successfully"
}

# Start the application
start_application() {
    echo "Starting the application..."
    echo "The banking system will be available at: http://localhost:3000"
    echo "Default login credentials:"
    echo "  Username: admin"
    echo "  Password: admin123"
    echo ""
    echo "Press Ctrl+C to stop the application"
    echo ""
    
    npm start
}

# Main setup process
main() {
    echo "Starting setup process..."
    echo ""
    
    # Check prerequisites
    check_nodejs
    check_npm
    check_mysql
    echo ""
    
    # Install dependencies
    install_dependencies
    echo ""
    
    # Setup database
    setup_database
    echo ""
    
    print_success "Setup completed successfully!"
    echo ""
    echo "Next steps:"
    echo "1. Start the application: npm start"
    echo "2. Open your browser and go to: http://localhost:3000"
    echo "3. Login with: admin / admin123"
    echo ""
    
    read -p "Do you want to start the application now? (y/n): " START_APP
    if [[ $START_APP == "y" || $START_APP == "Y" ]]; then
        start_application
    else
        echo "Setup completed. Run 'npm start' to start the application."
    fi
}

# Run main function
main
