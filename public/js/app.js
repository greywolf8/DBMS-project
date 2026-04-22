let authToken = localStorage.getItem('authToken');
let currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    if (authToken && currentUser.user_id) {
        showMainApp();
        loadDashboard();
    } else {
        showLoginModal();
    }
    
    // Setup event listeners
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    
    // Calculate loan payment on form change
    document.getElementById('loanApplicationForm')?.addEventListener('input', calculateLoanPayment);
});

// Login handling
async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('loginError');
    
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            authToken = data.token;
            currentUser = data.user;
            
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            showMainApp();
            loadDashboard();
        } else {
            errorDiv.textContent = data.error || 'Login failed';
            errorDiv.classList.remove('d-none');
        }
    } catch (error) {
        errorDiv.textContent = 'Network error. Please try again.';
        errorDiv.classList.remove('d-none');
    }
}

function showLoginModal() {
    const loginModal = new bootstrap.Modal(document.getElementById('loginModal'));
    loginModal.show();
    document.getElementById('mainApp').classList.add('d-none');
}

function showMainApp() {
    document.getElementById('loginModal').classList.remove('show');
    document.getElementById('mainApp').classList.remove('d-none');
    document.getElementById('currentUser').textContent = currentUser.username;
    
    // Hide login modal backdrop
    const modalBackdrop = document.querySelector('.modal-backdrop');
    if (modalBackdrop) {
        modalBackdrop.remove();
    }
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    authToken = null;
    currentUser = {};
    showLoginModal();
}

// API helper functions
async function apiCall(url, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        }
    };
    
    const response = await fetch(url, { ...defaultOptions, ...options });
    
    if (response.status === 401) {
        logout();
        return null;
    }
    
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'API request failed');
    }
    
    return await response.json();
}

// Dashboard functions
async function loadDashboard() {
    try {
        // Load dashboard stats
        const customers = await apiCall('/api/customers');
        const accounts = await apiCall('/api/accounts');
        const loans = await apiCall('/api/loans');
        const transactions = await apiCall('/api/transactions?limit=5');
        
        // Update stats
        document.getElementById('totalCustomers').textContent = customers?.length || 0;
        document.getElementById('totalAccounts').textContent = accounts?.length || 0;
        
        const totalBalance = accounts?.reduce((sum, acc) => sum + parseFloat(acc.balance), 0) || 0;
        document.getElementById('totalBalance').textContent = '$' + totalBalance.toFixed(2);
        
        const activeLoans = loans?.filter(loan => loan.status === 'active').length || 0;
        document.getElementById('activeLoans').textContent = activeLoans;
        
        // Update recent transactions table
        const tbody = document.querySelector('#recentTransactions tbody');
        tbody.innerHTML = '';
        
        if (transactions && transactions.length > 0) {
            transactions.forEach(transaction => {
                const row = tbody.insertRow();
                row.innerHTML = `
                    <td>${new Date(transaction.transaction_date).toLocaleDateString()}</td>
                    <td>${transaction.account_number}</td>
                    <td><span class="badge bg-primary">${transaction.transaction_type}</span></td>
                    <td class="text-monetary">$${parseFloat(transaction.amount).toFixed(2)}</td>
                    <td>${transaction.description}</td>
                `;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No recent transactions</td></tr>';
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// Customer functions
async function loadCustomers() {
    try {
        const customers = await apiCall('/api/customers');
        const tbody = document.querySelector('#customersTable tbody');
        tbody.innerHTML = '';
        
        if (customers && customers.length > 0) {
            customers.forEach(customer => {
                const row = tbody.insertRow();
                row.innerHTML = `
                    <td>${customer.customer_id}</td>
                    <td>${customer.first_name} ${customer.last_name}</td>
                    <td>${customer.email}</td>
                    <td>${customer.phone || '-'}</td>
                    <td>
                        <button class="btn btn-sm btn-info" onclick="viewCustomer(${customer.customer_id})">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-warning" onclick="editCustomer(${customer.customer_id})">
                            <i class="fas fa-edit"></i>
                        </button>
                    </td>
                `;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">No customers found</td></tr>';
        }
    } catch (error) {
        console.error('Error loading customers:', error);
    }
}

function showAddCustomerModal() {
    const modal = new bootstrap.Modal(document.getElementById('addCustomerModal'));
    modal.show();
}

async function addCustomer() {
    const form = document.getElementById('addCustomerForm');
    const formData = new FormData(form);
    
    try {
        const customerData = Object.fromEntries(formData);
        await apiCall('/api/customers', {
            method: 'POST',
            body: JSON.stringify(customerData)
        });
        
        bootstrap.Modal.getInstance(document.getElementById('addCustomerModal')).hide();
        form.reset();
        loadCustomers();
        showAlert('Customer added successfully', 'success');
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

// Account functions
async function loadAccounts() {
    try {
        const accounts = await apiCall('/api/accounts');
        const tbody = document.querySelector('#accountsTable tbody');
        tbody.innerHTML = '';
        
        if (accounts && accounts.length > 0) {
            accounts.forEach(account => {
                const row = tbody.insertRow();
                row.innerHTML = `
                    <td>${account.account_number}</td>
                    <td>${account.first_name} ${account.last_name}</td>
                    <td>${account.account_type}</td>
                    <td class="text-monetary">$${parseFloat(account.balance).toFixed(2)}</td>
                    <td><span class="badge bg-${getStatusColor(account.status)}">${account.status}</span></td>
                    <td>
                        <button class="btn btn-sm btn-info" onclick="viewAccount(${account.account_id})">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-success" onclick="depositToAccount(${account.account_id})">
                            <i class="fas fa-plus"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="withdrawFromAccount(${account.account_id})">
                            <i class="fas fa-minus"></i>
                        </button>
                    </td>
                `;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No accounts found</td></tr>';
        }
    } catch (error) {
        console.error('Error loading accounts:', error);
    }
}

async function showAddAccountModal() {
    try {
        // Load customers for dropdown
        const customers = await apiCall('/api/customers');
        const accountTypes = await apiCall('/api/account-types');
        
        const customerSelect = document.querySelector('#addAccountForm select[name="customer_id"]');
        const accountTypeSelect = document.querySelector('#addAccountForm select[name="account_type_id"]');
        
        customerSelect.innerHTML = '<option value="">Select Customer</option>';
        customers.forEach(customer => {
            customerSelect.innerHTML += `<option value="${customer.customer_id}">${customer.first_name} ${customer.last_name}</option>`;
        });
        
        accountTypeSelect.innerHTML = '<option value="">Select Account Type</option>';
        accountTypes.forEach(type => {
            accountTypeSelect.innerHTML += `<option value="${type.account_type_id}">${type.type_name} (Min: $${type.minimum_balance})</option>`;
        });
        
        const modal = new bootstrap.Modal(document.getElementById('addAccountModal'));
        modal.show();
    } catch (error) {
        console.error('Error loading account form:', error);
    }
}

async function addAccount() {
    const form = document.getElementById('addAccountForm');
    const formData = new FormData(form);
    
    try {
        // Convert form data to correct types
        const accountData = Object.fromEntries(formData);
        accountData.customer_id = parseInt(accountData.customer_id);
        accountData.account_type_id = parseInt(accountData.account_type_id);
        accountData.initial_deposit = parseFloat(accountData.initial_deposit);
        
        await apiCall('/api/accounts', {
            method: 'POST',
            body: JSON.stringify(accountData)
        });
        
        bootstrap.Modal.getInstance(document.getElementById('addAccountModal')).hide();
        form.reset();
        loadAccounts();
        showAlert('Account created successfully', 'success');
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

// Transaction functions
async function loadTransactions() {
    try {
        const type = document.getElementById('transactionType').value;
        const date = document.getElementById('transactionDate').value;
        
        let url = '/api/transactions';
        const params = [];
        
        if (type) params.push(`transaction_type=${type}`);
        if (date) params.push(`start_date=${date}&end_date=${date}`);
        
        if (params.length > 0) url += '?' + params.join('&');
        
        const transactions = await apiCall(url);
        const tbody = document.querySelector('#transactionsTable tbody');
        tbody.innerHTML = '';
        
        if (transactions && transactions.length > 0) {
            transactions.forEach(transaction => {
                const row = tbody.insertRow();
                row.innerHTML = `
                    <td>${new Date(transaction.transaction_date).toLocaleDateString()}</td>
                    <td>${transaction.account_number}</td>
                    <td><span class="badge bg-primary">${transaction.transaction_type}</span></td>
                    <td class="text-monetary">$${parseFloat(transaction.amount).toFixed(2)}</td>
                    <td>${transaction.description}</td>
                    <td class="text-monetary">$${parseFloat(transaction.balance_after).toFixed(2)}</td>
                `;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No transactions found</td></tr>';
        }
    } catch (error) {
        console.error('Error loading transactions:', error);
    }
}

function depositToAccount(accountId) {
    showTransactionModal('deposit', accountId);
}

function withdrawFromAccount(accountId) {
    showTransactionModal('withdrawal', accountId);
}

function showTransactionModal(type, accountId = null) {
    const modal = new bootstrap.Modal(document.getElementById('transactionModal'));
    const title = document.getElementById('transactionModalTitle');
    const submitBtn = document.getElementById('transactionSubmitBtn');
    const toAccountDiv = document.getElementById('toAccountDiv');
    
    title.textContent = type.charAt(0).toUpperCase() + type.slice(1);
    submitBtn.textContent = type.charAt(0).toUpperCase() + type.slice(1);
    submitBtn.onclick = () => processTransaction(type);
    
    // Show/hide transfer fields
    toAccountDiv.style.display = type === 'transfer' ? 'block' : 'none';
    
    // Load accounts for dropdown
    loadAccountsForTransaction(accountId);
    
    modal.show();
}

async function loadAccountsForTransaction(selectedAccountId = null) {
    try {
        const accounts = await apiCall('/api/accounts');
        const accountSelect = document.querySelector('#transactionForm select[name="account_id"]');
        const toAccountSelect = document.querySelector('#transactionForm select[name="to_account_id"]');
        
        accountSelect.innerHTML = '<option value="">Select Account</option>';
        toAccountSelect.innerHTML = '<option value="">Select Account</option>';
        
        accounts.forEach(account => {
            if (account.status === 'active') {
                accountSelect.innerHTML += `<option value="${account.account_id}">${account.account_number} - ${account.first_name} ${account.last_name}</option>`;
                toAccountSelect.innerHTML += `<option value="${account.account_id}">${account.account_number} - ${account.first_name} ${account.last_name}</option>`;
            }
        });
        
        if (selectedAccountId) {
            accountSelect.value = selectedAccountId;
        }
    } catch (error) {
        console.error('Error loading accounts for transaction:', error);
    }
}

async function processTransaction(type) {
    const form = document.getElementById('transactionForm');
    const formData = new FormData(form);
    
    try {
        const transactionData = Object.fromEntries(formData);
        
        let url = `/api/transactions/${type}`;
        if (type === 'transfer') {
            url = '/api/transactions/transfer';
        }
        
        await apiCall(url, {
            method: 'POST',
            body: JSON.stringify(transactionData)
        });
        
        bootstrap.Modal.getInstance(document.getElementById('transactionModal')).hide();
        form.reset();
        loadTransactions();
        loadAccounts();
        showAlert('Transaction processed successfully', 'success');
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

// Loan functions
async function loadLoans() {
    try {
        const loans = await apiCall('/api/loans');
        const tbody = document.querySelector('#loansTable tbody');
        tbody.innerHTML = '';
        
        if (loans && loans.length > 0) {
            loans.forEach(loan => {
                const row = tbody.insertRow();
                row.innerHTML = `
                    <td>${loan.first_name} ${loan.last_name}</td>
                    <td class="text-monetary">$${parseFloat(loan.loan_amount).toFixed(2)}</td>
                    <td>${(parseFloat(loan.interest_rate) * 100).toFixed(2)}%</td>
                    <td>${loan.loan_term_months} months</td>
                    <td class="text-monetary">$${parseFloat(loan.monthly_payment).toFixed(2)}</td>
                    <td><span class="badge bg-${getLoanStatusColor(loan.status)}">${loan.status}</span></td>
                    <td class="text-monetary">$${parseFloat(loan.remaining_balance).toFixed(2)}</td>
                    <td>
                        ${loan.status === 'pending' ? `<button class="btn btn-sm btn-success" onclick="approveLoan(${loan.loan_id})">
                            <i class="fas fa-check"></i> Approve
                        </button>` : ''}
                        ${loan.status === 'active' ? `<button class="btn btn-sm btn-primary" onclick="makeLoanPayment(${loan.loan_id})">
                            <i class="fas fa-dollar-sign"></i> Payment
                        </button>` : ''}
                    </td>
                `;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center">No loans found</td></tr>';
        }
    } catch (error) {
        console.error('Error loading loans:', error);
    }
}

function showLoanApplicationModal() {
    const modal = new bootstrap.Modal(document.getElementById('loanApplicationModal'));
    modal.show();
    loadCustomersForLoan();
}

async function loadCustomersForLoan() {
    try {
        const customers = await apiCall('/api/customers');
        const customerSelect = document.querySelector('#loanApplicationForm select[name="customer_id"]');
        
        customerSelect.innerHTML = '<option value="">Select Customer</option>';
        customers.forEach(customer => {
            customerSelect.innerHTML += `<option value="${customer.customer_id}">${customer.first_name} ${customer.last_name}</option>`;
        });
        
        // Load accounts when customer is selected
        customerSelect.addEventListener('change', async function() {
            const customerId = this.value;
            const accountSelect = document.querySelector('#loanApplicationForm select[name="account_id"]');
            
            if (customerId) {
                const accounts = await apiCall(`/api/accounts?customer_id=${customerId}`);
                accountSelect.innerHTML = '<option value="">Select Account</option>';
                accounts.forEach(account => {
                    accountSelect.innerHTML += `<option value="${account.account_id}">${account.account_number} - ${account.account_type}</option>`;
                });
            } else {
                accountSelect.innerHTML = '<option value="">Select Account</option>';
            }
        });
    } catch (error) {
        console.error('Error loading customers for loan:', error);
    }
}

function calculateLoanPayment() {
    const form = document.getElementById('loanApplicationForm');
    const amount = parseFloat(form.loan_amount.value) || 0;
    const rate = parseFloat(form.interest_rate.value) || 0;
    const term = parseInt(form.loan_term_months.value) || 0;
    
    if (amount > 0 && rate > 0 && term > 0) {
        const monthlyRate = rate / 100 / 12;
        const payment = amount * monthlyRate * Math.pow(1 + monthlyRate, term) / (Math.pow(1 + monthlyRate, term) - 1);
        document.getElementById('estimatedPayment').textContent = payment.toFixed(2);
    } else {
        document.getElementById('estimatedPayment').textContent = '0.00';
    }
}

async function applyForLoan() {
    const form = document.getElementById('loanApplicationForm');
    const formData = new FormData(form);
    
    try {
        // Convert form data to correct types
        const loanData = Object.fromEntries(formData);
        loanData.customer_id = parseInt(loanData.customer_id);
        loanData.account_id = parseInt(loanData.account_id);
        loanData.loan_amount = parseFloat(loanData.loan_amount);
        loanData.loan_term_months = parseInt(loanData.loan_term_months);
        // Convert interest rate from percentage to decimal
        loanData.interest_rate = parseFloat(loanData.interest_rate) / 100;
        
        await apiCall('/api/loans/apply', {
            method: 'POST',
            body: JSON.stringify(loanData)
        });
        
        bootstrap.Modal.getInstance(document.getElementById('loanApplicationModal')).hide();
        form.reset();
        loadLoans();
        showAlert('Loan application submitted successfully', 'success');
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

async function approveLoan(loanId) {
    try {
        await apiCall(`/api/loans/${loanId}/approve`, {
            method: 'PATCH'
        });
        
        loadLoans();
        showAlert('Loan approved and disbursed successfully', 'success');
    } catch (error) {
        showAlert(error.message, 'danger');
    }
}

// Helper functions
function getStatusColor(status) {
    const colors = {
        'active': 'success',
        'inactive': 'secondary',
        'frozen': 'warning',
        'closed': 'danger'
    };
    return colors[status] || 'secondary';
}

function getLoanStatusColor(status) {
    const colors = {
        'pending': 'warning',
        'approved': 'info',
        'active': 'success',
        'paid_off': 'primary',
        'defaulted': 'danger'
    };
    return colors[status] || 'secondary';
}

function showAlert(message, type) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed top-0 start-50 translate-middle-x mt-3`;
    alertDiv.style.zIndex = '9999';
    alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(alertDiv);
    
    setTimeout(() => {
        alertDiv.remove();
    }, 5000);
}

// Tab change handlers
document.addEventListener('shown.bs.tab', function (e) {
    const target = e.target.getAttribute('href');
    
    switch(target) {
        case '#dashboard':
            loadDashboard();
            break;
        case '#customers':
            loadCustomers();
            break;
        case '#accounts':
            loadAccounts();
            break;
        case '#transactions':
            loadTransactions();
            break;
        case '#loans':
            loadLoans();
            break;
    }
});
