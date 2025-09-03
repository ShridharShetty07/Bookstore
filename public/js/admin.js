// Library Management System - Admin Panel JavaScript

class AdminPanel {
    constructor() {
        this.currentUser = null;
        this.token = localStorage.getItem('token');
        this.currentSection = 'dashboard';
        this.charts = {};
        
        this.init();
    }

    init() {
        this.checkAuthStatus();
        this.setupEventListeners();
        this.loadDashboard();
        this.setupCharts();
    }

    setupEventListeners() {
        // Sidebar navigation
        document.querySelectorAll('.sidebar .nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.getAttribute('data-section');
                this.showSection(section);
            });
        });

        // Logout
        document.getElementById('logoutBtn').addEventListener('click', (e) => {
            e.preventDefault();
            this.handleLogout();
        });

        // Forms
        document.getElementById('addBookForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddBook();
        });

        document.getElementById('issueBookForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleIssueBook();
        });

        // Search and filters
        document.getElementById('bookSearch').addEventListener('input', (e) => {
            this.debounce(() => this.loadBooks(), 500);
        });

        document.getElementById('bookCategoryFilter').addEventListener('change', () => {
            this.loadBooks();
        });

        // Transaction filters
        document.getElementById('transactionStatus').addEventListener('change', () => {
            this.loadTransactions();
        });

        document.getElementById('transactionDateFrom').addEventListener('change', () => {
            this.loadTransactions();
        });

        document.getElementById('transactionDateTo').addEventListener('change', () => {
            this.loadTransactions();
        });
    }

    // Authentication Methods
    checkAuthStatus() {
        if (!this.token) {
            window.location.href = '/';
            return;
        }

        // Verify token and get user info
        fetch('/api/auth/profile', {
            headers: {
                'Authorization': `Bearer ${this.token}`
            }
        })
        .then(response => {
            if (response.ok) {
                return response.json();
            } else {
                throw new Error('Invalid token');
            }
        })
        .then(data => {
            this.currentUser = data.user;
            if (this.currentUser.role !== 'admin') {
                window.location.href = '/';
                return;
            }
            this.updateUI();
        })
        .catch(error => {
            console.error('Auth error:', error);
            window.location.href = '/';
        });
    }

    updateUI() {
        document.getElementById('adminUsername').textContent = this.currentUser.username;
    }

    handleLogout() {
        this.token = null;
        this.currentUser = null;
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
    }

    // Navigation Methods
    showSection(sectionId) {
        // Hide all sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.style.display = 'none';
        });

        // Show selected section
        document.getElementById(sectionId).style.display = 'block';

        // Update active nav link
        document.querySelectorAll('.sidebar .nav-link').forEach(link => {
            link.classList.remove('active');
        });
        document.querySelector(`[data-section="${sectionId}"]`).classList.add('active');

        this.currentSection = sectionId;

        // Load section-specific data
        switch (sectionId) {
            case 'dashboard':
                this.loadDashboard();
                break;
            case 'books':
                this.loadBooks();
                break;
            case 'users':
                this.loadUsers();
                break;
            case 'transactions':
                this.loadTransactions();
                break;
            case 'reports':
                this.loadReports();
                break;
        }
    }

    // Dashboard Methods
    async loadDashboard() {
        try {
            const response = await fetch('/api/transactions/stats/dashboard', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.updateDashboardStats(data.stats);
                this.updateRecentTransactions(data.recentTransactions);
                this.updateOverdueBooks(data.overdueBooks);
                this.updatePopularBooks(data.popularBooks);
            }
        } catch (error) {
            console.error('Failed to load dashboard:', error);
        }
    }

    updateDashboardStats(stats) {
        document.getElementById('totalBooks').textContent = stats.totalBooks;
        document.getElementById('totalUsers').textContent = stats.totalUsers;
        document.getElementById('todayIssued').textContent = stats.todayPurchased; // Renamed from todayIssued
        document.getElementById('overdueBooks').textContent = stats.delayedOrders; // Renamed from overdueBooks
    }

    updateRecentTransactions(transactions) {
        const container = document.getElementById('recentTransactions');
        
        if (transactions.length === 0) {
            container.innerHTML = '<p class="text-muted">No recent orders</p>';
            return;
        }

        container.innerHTML = transactions.map(transaction => {
            const orderDate = moment(transaction.issue_date).format('YYYY-MM-DD'); // purchase date
            const iconClass = transaction.status === 'issued' ? 'issue' : 'return'; // 'issue' for processing, 'return' for delivered
            const iconText = transaction.status === 'issued' ? '📦' : '✅';
            
            return `
                <div class="activity-item d-flex align-items-center">
                    <div class="activity-icon ${iconClass}">
                        ${iconText}
                    </div>
                    <div class="flex-grow-1">
                        <div class="fw-bold">${transaction.username}</div>
                        <div class="text-muted">${transaction.title} by ${transaction.author}</div>
                        <small class="text-muted">${orderDate}</small>
                    </div>
                </div>
            `;
        }).join('');
    }

    updateOverdueBooks(overdueBooks) {
        const container = document.getElementById('overdueList');
        
        if (overdueBooks.length === 0) {
            container.innerHTML = '<p class="text-muted">No delayed orders</p>';
            return;
        }

        container.innerHTML = overdueBooks.map(book => {
            return `
                <div class="overdue-item d-flex justify-content-between align-items-center">
                    <div>
                        <div class="fw-bold">${book.title}</div>
                        <div class="text-muted">${book.username}</div>
                    </div>
                    <span class="days-overdue">${book.days_delayed} days delayed</span>
                </div>
            `;
        }).join('');
    }

    updatePopularBooks(popularBooks) {
        // This could be used for charts or additional dashboard widgets
        console.log('Popular books:', popularBooks);
    }

    // Books Management Methods
    async loadBooks() {
        try {
            const search = document.getElementById('bookSearch').value;
            const category = document.getElementById('bookCategoryFilter').value;
            
            const params = new URLSearchParams({
                search: search,
                category: category,
                limit: 50
            });

            const response = await fetch(`/api/books?${params}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.displayBooksTable(data.books);
                this.updateBookCategoryFilter(data.categories || []);
            }
        } catch (error) {
            console.error('Failed to load books:', error);
        }
    }

    displayBooksTable(books) {
        const tbody = document.getElementById('booksTableBody');
        
        if (books.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No books found</td></tr>';
            return;
        }

        tbody.innerHTML = books.map(book => `
            <tr>
                <td>${book.title}</td>
                <td>${book.author}</td>
                <td>${book.category}</td>
                <td>${book.quantity}</td>
                <td>
                    <span class="badge ${book.available_quantity > 0 ? 'bg-success' : 'bg-danger'}">
                        ${book.available_quantity}
                    </span>
                </td>
                <td>
                    <button class="btn btn-sm btn-outline-primary me-1" onclick="admin.editBook(${book.id})">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="admin.deleteBook(${book.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }

    updateBookCategoryFilter(categories) {
        const filter = document.getElementById('bookCategoryFilter');
        const currentValue = filter.value;
        
        // Keep existing options and add new ones
        const existingOptions = Array.from(filter.options).map(opt => opt.value);
        categories.forEach(category => {
            if (!existingOptions.includes(category)) {
                const option = document.createElement('option');
                option.value = category;
                option.textContent = category;
                filter.appendChild(option);
            }
        });
    }

    async handleAddBook() {
        const formData = {
            title: document.getElementById('bookTitle').value,
            author: document.getElementById('bookAuthor').value,
            category: document.getElementById('bookCategory').value,
            isbn: document.getElementById('bookISBN').value,
            quantity: parseInt(document.getElementById('bookQuantity').value),
            description: document.getElementById('bookDescription').value,
            cover_image: document.getElementById('bookCover').value
        };

        try {
            const response = await fetch('/api/books', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Book added successfully!', 'success');
                this.hideModal('addBookModal');
                document.getElementById('addBookForm').reset();
                this.loadBooks();
                this.loadDashboard();
            } else {
                this.showAlert(data.message || 'Failed to add book', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error. Please try again.', 'danger');
        }
    }

    async editBook(bookId) {
        // Implementation for editing books
        console.log('Edit book:', bookId);
    }

    async deleteBook(bookId) {
        if (!confirm('Are you sure you want to delete this book?')) {
            return;
        }

        try {
            const response = await fetch(`/api/books/${bookId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Book deleted successfully!', 'success');
                this.loadBooks();
                this.loadDashboard();
            } else {
                this.showAlert(data.message || 'Failed to delete book', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error. Please try again.', 'danger');
        }
    }

    // Users Management Methods
    async loadUsers() {
        try {
            const response = await fetch('/api/users', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.displayUsersTable(data.users);
            }
        } catch (error) {
            console.error('Failed to load users:', error);
        }
    }

    displayUsersTable(users) {
        const tbody = document.getElementById('usersTableBody');
        
        if (users.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No users found</td></tr>';
            return;
        }

        tbody.innerHTML = users.map(user => {
            const createdDate = new Date(user.created_at).toLocaleDateString();
            
            return `
                <tr>
                    <td>${user.username}</td>
                    <td>${user.email}</td>
                    <td>
                        <span class="badge ${user.role === 'admin' ? 'bg-danger' : 'bg-secondary'}">
                            ${user.role}
                        </span>
                    </td>
                    <td>
                        <span class="badge ${user.is_active ? 'bg-success' : 'bg-danger'}">
                            ${user.is_active ? 'Active' : 'Inactive'}
                        </span>
                    </td>
                    <td>${createdDate}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary me-1" onclick="admin.editUser(${user.id})">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-warning" onclick="admin.toggleUserStatus(${user.id})">
                            <i class="fas fa-power-off"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    async editUser(userId) {
        // Implementation for editing users
        console.log('Edit user:', userId);
    }

    async toggleUserStatus(userId) {
        try {
            const response = await fetch(`/api/users/${userId}/toggle-status`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert(data.message, 'success');
                this.loadUsers();
            } else {
                this.showAlert(data.message || 'Failed to toggle user status', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error. Please try again.', 'danger');
        }
    }

    // Transactions Methods
    async loadTransactions() {
        try {
            const status = document.getElementById('transactionStatus').value;
            const dateFrom = document.getElementById('transactionDateFrom').value;
            const dateTo = document.getElementById('transactionDateTo').value;
            
            const params = new URLSearchParams({
                status: status,
                date_from: dateFrom,
                date_to: dateTo,
                limit: 50
            });

            const response = await fetch(`/api/transactions?${params}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.displayTransactionsTable(data.transactions);
            }
        } catch (error) {
            console.error('Failed to load transactions:', error);
        }
    }

    displayTransactionsTable(transactions) {
        const tbody = document.getElementById('transactionsTableBody');
        
        if (transactions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No orders found</td></tr>';
            return;
        }

        tbody.innerHTML = transactions.map(transaction => {
            const purchaseDate = moment(transaction.issue_date).format('YYYY-MM-DD');
            const deliveryDate = moment(transaction.due_date).format('YYYY-MM-DD');
            
            let actionButton = '';
            if (transaction.status === 'issued') {
                actionButton = `<button class="btn btn-sm btn-success" onclick="admin.markOrderAsDelivered(${transaction.id})">
                                    <i class="fas fa-truck-loading me-1"></i>Mark Delivered
                                </button>`;
            } else if (transaction.status === 'returned') {
                actionButton = '<span class="text-muted">Delivered</span>';
            }
            
            return `
                <tr>
                    <td>${transaction.username}</td>
                    <td>${transaction.title}</td>
                    <td>${purchaseDate}</td>
                    <td>${deliveryDate}</td>
                    <td>
                        <span class="badge ${this.getStatusBadgeClass(transaction.status)}">
                            ${this.getOrderStatusText(transaction.status)}
                        </span>
                    </td>
                    <td>
                        ${actionButton}
                    </td>
                </tr>
            `;
        }).join('');
    }

    getStatusBadgeClass(status) {
        switch (status) {
            case 'issued': return 'bg-warning'; // Processing / Purchased
            case 'returned': return 'bg-success'; // Delivered
            case 'overdue': return 'bg-danger'; // Delayed / Problem
            default: return 'bg-secondary';
        }
    }

    getOrderStatusText(status) {
        switch (status) {
            case 'issued': return 'Processing';
            case 'returned': return 'Delivered';
            case 'overdue': return 'Delayed/Problem';
            default: return status;
        }
    }

    async markOrderAsDelivered(transactionId) {
        if (!confirm('Are you sure you want to mark this order as delivered?')) {
            return;
        }

        try {
            const response = await fetch(`/api/transactions/return/${transactionId}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Order marked as delivered successfully!', 'success');
                this.loadTransactions();
                this.loadDashboard();
            } else {
                this.showAlert(data.message || 'Failed to mark order as delivered', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error. Please try again.', 'danger');
        }
    }

    // Issue Book Methods
    async handleIssueBook() {
        const formData = {
            user_id: document.getElementById('issueUser').value,
            book_id: document.getElementById('issueBook').value,
            due_date: document.getElementById('issueDueDate').value
        };

        try {
            const response = await fetch('/api/transactions/issue', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Order issued successfully!', 'success');
                this.hideModal('issueBookModal');
                document.getElementById('issueBookForm').reset();
                this.loadTransactions();
                this.loadDashboard();
            } else {
                this.showAlert(data.message || 'Failed to issue order', 'danger');
            }
        } catch (error) {
            this.showAlert('Network error. Please try again.', 'danger');
        }
    }

    // Reports and Analytics Methods
    async loadReports() {
        try {
            const response = await fetch('/api/admin/analytics', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.updateCharts(data);
            }
        } catch (error) {
            console.error('Failed to load reports:', error);
        }
    }

    setupCharts() {
        // Borrowing trends chart
        const borrowingCtx = document.getElementById('borrowingChart');
        if (borrowingCtx) {
            this.charts.borrowing = new Chart(borrowingCtx, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Orders Placed', // Renamed label
                        data: [],
                        borderColor: '#0d6efd',
                        backgroundColor: 'rgba(13, 110, 253, 0.1)',
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }

        // Category distribution chart
        const categoryCtx = document.getElementById('categoryChart');
        if (categoryCtx) {
            this.charts.category = new Chart(categoryCtx, {
                type: 'doughnut',
                data: {
                    labels: [],
                    datasets: [{
                        data: [],
                        backgroundColor: [
                            '#0d6efd', '#198754', '#ffc107', '#dc3545', '#6c757d',
                            '#0dcaf0', '#fd7e14', '#6f42c1', '#e83e8c', '#20c997'
                        ]
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    }

    updateCharts(data) {
        // Update borrowing trends chart
        if (this.charts.borrowing && data.borrowingTrends) {
            this.charts.borrowing.data.labels = data.borrowingTrends.map(item => item.date);
            this.charts.borrowing.data.datasets[0].data = data.borrowingTrends.map(item => item.count);
            this.charts.borrowing.update();
        }

        // Update category distribution chart
        if (this.charts.category && data.categoryDistribution) {
            this.charts.category.data.labels = data.categoryDistribution.map(item => item.category);
            this.charts.category.data.datasets[0].data = data.categoryDistribution.map(item => item.count);
            this.charts.category.update();
        }
    }

    // Utility Methods
    showModal(modalId) {
        const modal = new bootstrap.Modal(document.getElementById(modalId));
        modal.show();
    }

    hideModal(modalId) {
        const modal = bootstrap.Modal.getInstance(document.getElementById(modalId));
        if (modal) {
            modal.hide();
        }
    }

    showAlert(message, type = 'info') {
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
        alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
        alertDiv.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        document.body.appendChild(alertDiv);
        
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.remove();
            }
        }, 5000);
    }

    debounce(func, wait) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(func, wait);
    }

    refreshDashboard() {
        this.loadDashboard();
    }

    generateReport(type) {
        console.log('Generate report:', type);
        // Implementation for generating reports
    }
}

// Initialize the admin panel when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.admin = new AdminPanel();
});
