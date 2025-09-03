// Library Management System - Main Application JavaScript

class LibraryApp {
    constructor() {
        this.currentUser = null;
        this.token = localStorage.getItem('token');
        this.currentPage = 1;
        this.booksPerPage = 12;
        this.currentSearch = '';
        this.currentCategory = '';
        this.cart = JSON.parse(localStorage.getItem('cart')) || [];
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuthStatus();
        this.loadBooks();
        this.loadCategories();
        this.updateStats();
        this.updateCartCount();
    }

    setupEventListeners() {
        // Search and filter
        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.currentSearch = e.target.value;
            this.debounce(() => this.loadBooks(), 500);
        });

        document.getElementById('categoryFilter').addEventListener('change', (e) => {
            this.currentCategory = e.target.value;
            this.currentPage = 1;
            this.loadBooks();
        });

        // Forms
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });

        // Logout
        document.getElementById('logoutBtn').addEventListener('click', (e) => {
            e.preventDefault();
            this.handleLogout();
        });

        // Checkout
        document.getElementById('checkoutBtn').addEventListener('click', (e) => {
            e.preventDefault();
            this.handleCheckout();
        });

        // Navigation
        document.querySelectorAll('a[href^="#"]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = link.getAttribute('href').substring(1); // Get the section ID
                const target = document.getElementById(targetId);

                if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                }

                // Special handling for the cart section
                if (targetId === 'cart') {
                    this.displayCart();
                }
            });
        });
    }

    // Authentication Methods
    async handleLogin() {
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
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
                this.token = data.token;
                this.currentUser = data.user;
                localStorage.setItem('token', this.token);
                localStorage.setItem('user', JSON.stringify(this.currentUser));
                
                this.updateUIAfterAuth();
                this.hideModal('loginModal');
                this.showAlert('Login successful!', 'success');

                if (data.redirectTo) {
                    window.location.href = data.redirectTo;
                } else {
                    // Clear form
                    document.getElementById('loginForm').reset();
                    errorDiv.style.display = 'none';
                }

            } else {
                errorDiv.textContent = data.message || 'Login failed';
                errorDiv.style.display = 'block';
            }
        } catch (error) {
            errorDiv.textContent = 'Network error. Please try again.';
            errorDiv.style.display = 'block';
        }
    }

    async handleRegister() {
        const username = document.getElementById('registerUsername').value;
        const email = document.getElementById('registerEmail').value;
        const password = document.getElementById('registerPassword').value;
        const errorDiv = document.getElementById('registerError');

        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, email, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.showAlert('Registration successful! Please login.', 'success');
                this.hideModal('registerModal');
                
                // Clear form
                document.getElementById('registerForm').reset();
                errorDiv.style.display = 'none';
                
                // Switch to login modal
                setTimeout(() => {
                    this.showModal('loginModal');
                }, 1000);
            } else {
                errorDiv.textContent = data.message || 'Registration failed';
                errorDiv.style.display = 'block';
            }
        } catch (error) {
            errorDiv.textContent = 'Network error. Please try again.';
            errorDiv.style.display = 'block';
        }
    }

    handleLogout() {
        this.token = null;
        this.currentUser = null;
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        
        this.updateUIAfterAuth();
        this.showAlert('Logged out successfully', 'info');
        this.cart = []; // Clear cart on logout
        localStorage.removeItem('cart');
        this.updateCartCount();
        this.displayCart();
    }

    checkAuthStatus() {
        if (this.token && this.currentUser) {
            this.updateUIAfterAuth();
        }
    }

    updateUIAfterAuth() {
        const authSection = document.getElementById('authSection');
        const userMenu = document.getElementById('userMenu');
        const userSection = document.getElementById('userSection');
        const usernameSpan = document.getElementById('username');

        if (this.currentUser) {
            authSection.style.display = 'none';
            userMenu.style.display = 'block';
            userSection.style.display = 'block';
            usernameSpan.textContent = this.currentUser.username;
            
            // Load user's books
            this.loadMyBooks();
            this.updateCartCount();
            this.displayCart();
        } else {
            authSection.style.display = 'block';
            userMenu.style.display = 'none';
            userSection.style.display = 'none';
            usernameSpan.textContent = 'User';
            
            // Clear user's books section
            document.getElementById('myBooksContainer').innerHTML = '';
            this.cart = [];
            localStorage.removeItem('cart');
            this.updateCartCount();
            this.displayCart();
        }
    }

    // Cart Management Methods
    displayCart() {
        const container = document.getElementById('cartContainer');
        if (this.cart.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4">
                    <i class="fas fa-shopping-cart fa-2x text-muted mb-3"></i>
                    <h5>Your cart is empty</h5>
                    <p class="text-muted">Browse our books and add them to your cart!</p>
                </div>
            `;
            document.getElementById('cartActions').style.display = 'none';
            return;
        }

        container.innerHTML = this.cart.map(item => `
            <div class="card mb-3">
                <div class="card-body">
                    <div class="row align-items-center">
                        <div class="col-md-2">
                            <img src="${item.cover_image || 'https://via.placeholder.com/100x150?text=No+Cover'}" 
                                 class="img-fluid rounded" alt="${item.title}">
                        </div>
                        <div class="col-md-6">
                            <h5 class="card-title">${item.title}</h5>
                            <p class="card-text text-muted">by ${item.author}</p>
                        </div>
                        <div class="col-md-4 text-end">
                            <button class="btn btn-danger btn-sm" onclick="app.removeFromCart(${item.id})">
                                <i class="fas fa-trash me-1"></i>Remove
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
        document.getElementById('cartActions').style.display = 'block';
    }

    async handleCheckout() {
        if (this.cart.length === 0) {
            this.showAlert('Your cart is empty', 'warning');
            return;
        }

        if (!this.currentUser) {
            this.showAlert('Please login to checkout books', 'warning');
            return;
        }

        // Simulate payment confirmation
        const paymentConfirmed = confirm('Proceed to payment? (This is a simulation)');
        if (!paymentConfirmed) {
            this.showAlert('Payment cancelled.', 'info');
            return;
        }

        try {
            // Prepare transactions for each book in the cart
            const checkoutPromises = this.cart.map(book => {
                return fetch('/api/transactions/issue', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.token}`
                    },
                    body: JSON.stringify({
                        book_id: book.id
                    })
                });
            });

            const results = await Promise.allSettled(checkoutPromises);
            let allSuccessful = true;
            const successfulPurchases = [];
            const failedPurchases = [];

            results.forEach((result, index) => {
                const book = this.cart[index];
                if (result.status === 'fulfilled' && result.value.ok) {
                    successfulPurchases.push(book.title);
                } else {
                    allSuccessful = false;
                    failedPurchases.push(book.title);
                    console.error(`Failed to purchase ${book.title}:`, result.reason || 'Unknown error');
                }
            });

            if (allSuccessful) {
                this.showAlert('All items purchased successfully! Estimated delivery will be calculated.', 'success');
                this.cart = []; // Clear cart
                localStorage.removeItem('cart');
            } else {
                let message = 'Some items could not be purchased.';
                if (successfulPurchases.length > 0) {
                    message += ` Successfully purchased: ${successfulPurchases.join(', ')}.`;
                }
                if (failedPurchases.length > 0) {
                    message += ` Failed to purchase: ${failedPurchases.join(', ')}.`;
                }
                this.showAlert(message, 'warning');
            }
            
            this.updateCartCount();
            this.displayCart();
            this.loadBooks(); // Refresh available books list
            this.loadMyBooks(); // Refresh user's purchased books (now 'My Orders')
            this.updateStats(); // Update dashboard stats

        } catch (error) {
            console.error('Checkout error:', error);
            this.showAlert('Network error during checkout. Please try again.', 'danger');
        }
    }

    // Book Management Methods
    async loadBooks() {
        const container = document.getElementById('booksContainer');
        container.innerHTML = '<div class="col-12 text-center"><div class="spinner-border text-primary" role="status"></div></div>';

        try {
            const params = new URLSearchParams({
                page: this.currentPage,
                limit: this.booksPerPage,
                search: this.currentSearch,
                category: this.currentCategory
            });

            const response = await fetch(`/api/books?${params}`);
            const data = await response.json();

            if (response.ok) {
                this.displayBooks(data.books);
                this.displayPagination(data.pagination);
                this.updateCategoryFilter(data.categories);
            } else {
                container.innerHTML = '<div class="col-12"><div class="alert alert-danger">Failed to load books</div></div>';
            }
        } catch (error) {
            container.innerHTML = '<div class="col-12"><div class="alert alert-danger">Network error</div></div>';
        }
    }

    displayBooks(books) {
        const container = document.getElementById('booksContainer');
        
        if (books.length === 0) {
            container.innerHTML = `
                <div class="col-12">
                    <div class="text-center py-5">
                        <i class="fas fa-book-open fa-3x text-muted mb-3"></i>
                        <h4>No books found</h4>
                        <p class="text-muted">Try adjusting your search criteria</p>
                    </div>
                </div>
            `;
            return;
        }

        container.innerHTML = books.map(book => `
            <div class="col-lg-3 col-md-4 col-sm-6 mb-4">
                <div class="card book-card h-100">
                    <img src="${book.cover_image || 'https://via.placeholder.com/300x400?text=No+Cover'}" 
                         class="card-img-top" alt="${book.title}">
                    <div class="card-body d-flex flex-column">
                        <h5 class="card-title">${book.title}</h5>
                        <p class="card-text text-muted">by ${book.author}</p>
                        <p class="card-text">
                            <span class="badge bg-secondary me-2">${book.category}</span>
                            <span class="badge ${book.available_quantity > 0 ? 'bg-success' : 'bg-danger'}">
                                ${book.available_quantity > 0 ? 'Available' : 'Not Available'}
                            </span>
                        </p>
                        <div class="mt-auto">
                            <div class="btn-group w-100" role="group">
                                <button class="btn btn-outline-primary btn-sm" onclick="app.showBookDetails(${book.id})">
                                    <i class="fas fa-info-circle me-1"></i>Details
                                </button>
                                ${this.currentUser && book.available_quantity > 0 && !this.isBookInCart(book.id) ? 
                                    `<button class="btn btn-primary btn-sm" onclick="app.addToCart(${book.id}, '${book.title.replace(/'/g, '\'')}', '${book.author.replace(/'/g, '\'')}', '${book.cover_image || ''}')">
                                        <i class="fas fa-cart-plus me-1"></i>Add to Cart
                                    </button>` : 
                                    this.currentUser && book.available_quantity > 0 && this.isBookInCart(book.id) ? 
                                    `<button class="btn btn-warning btn-sm" disabled>
                                        <i class="fas fa-check me-1"></i>In Cart
                                    </button>` : 
                                    ''
                                }
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    isBookInCart(bookId) {
        return this.cart.some(item => item.id === bookId);
    }

    addToCart(bookId, title, author, cover_image) {
        if (!this.currentUser) {
            this.showAlert('Please login to add books to cart', 'warning');
            return;
        }

        if (this.isBookInCart(bookId)) {
            this.showAlert('Book already in cart', 'info');
            return;
        }

        this.cart.push({ id: bookId, title, author, cover_image });
        localStorage.setItem('cart', JSON.stringify(this.cart));
        this.updateCartCount();
        this.showAlert('Book added to cart!', 'success');
        this.loadBooks(); // Refresh book list to update button state
    }

    removeFromCart(bookId) {
        this.cart = this.cart.filter(item => item.id !== bookId);
        localStorage.setItem('cart', JSON.stringify(this.cart));
        this.updateCartCount();
        this.showAlert('Book removed from cart', 'info');
        this.displayCart(); // Refresh cart display
        this.loadBooks(); // Refresh book list to update button state
    }

    updateCartCount() {
        document.getElementById('cartItemCount').textContent = this.cart.length;
        const cartSectionNav = document.getElementById('cartSection');
        if (this.cart.length > 0) {
            cartSectionNav.style.display = 'block';
            document.getElementById('cartActions').style.display = 'block';
        } else {
            cartSectionNav.style.display = 'none';
            document.getElementById('cartActions').style.display = 'none';
        }
    }

    displayPagination(pagination) {
        const paginationContainer = document.getElementById('pagination');
        
        if (pagination.totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }

        let paginationHTML = '';
        
        // Previous button
        paginationHTML += `
            <li class="page-item ${pagination.hasPrev ? '' : 'disabled'}">
                <a class="page-link" href="#" onclick="app.goToPage(${pagination.currentPage - 1})">Previous</a>
            </li>
        `;

        // Page numbers
        for (let i = 1; i <= pagination.totalPages; i++) {
            if (i === 1 || i === pagination.totalPages || 
                (i >= pagination.currentPage - 2 && i <= pagination.currentPage + 2)) {
                paginationHTML += `
                    <li class="page-item ${i === pagination.currentPage ? 'active' : ''}">
                        <a class="page-link" href="#" onclick="app.goToPage(${i})">${i}</a>
                    </li>
                `;
            } else if (i === pagination.currentPage - 3 || i === pagination.currentPage + 3) {
                paginationHTML += '<li class="page-item disabled"><span class="page-link">...</span></li>';
            }
        }

        // Next button
        paginationHTML += `
            <li class="page-item ${pagination.hasNext ? '' : 'disabled'}">
                <a class="page-link" href="#" onclick="app.goToPage(${pagination.currentPage + 1})">Next</a>
            </li>
        `;

        paginationContainer.innerHTML = paginationHTML;
    }

    goToPage(page) {
        this.currentPage = page;
        this.loadBooks();
        window.scrollTo({ top: document.getElementById('books').offsetTop, behavior: 'smooth' });
    }

    updateCategoryFilter(categories) {
        const filter = document.getElementById('categoryFilter');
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

    async loadCategories() {
        try {
            const response = await fetch('/api/books');
            const data = await response.json();
            
            if (response.ok) {
                this.updateCategoryFilter(data.categories || []);
            }
        } catch (error) {
            console.error('Failed to load categories:', error);
        }
    }

    // Book Details and Actions
    async showBookDetails(bookId) {
        try {
            const response = await fetch(`/api/books/${bookId}`);
            const data = await response.json();

            if (response.ok) {
                const book = data.book;
                document.getElementById('bookModalTitle').textContent = book.title;
                
                document.getElementById('bookModalBody').innerHTML = `
                    <div class="row">
                        <div class="col-md-4">
                            <img src="${book.cover_image || 'https://via.placeholder.com/300x400?text=No+Cover'}" 
                                 class="img-fluid rounded" alt="${book.title}">
                        </div>
                        <div class="col-md-8">
                            <h5>${book.title}</h5>
                            <p><strong>Author:</strong> ${book.author}</p>
                            <p><strong>Category:</strong> ${book.category}</p>
                            <p><strong>ISBN:</strong> ${book.isbn || 'N/A'}</p>
                            <p><strong>Quantity:</strong> ${book.quantity}</p>
                            <p><strong>Available:</strong> ${book.available_quantity}</p>
                            ${book.description ? `<p><strong>Description:</strong> ${book.description}</p>` : ''}
                            <div class="mt-3">
                                ${this.currentUser && book.available_quantity > 0 ? 
                                    `<button class="btn btn-primary" onclick="app.addBookToCartFromDetails(${book.id}, '${book.title.replace(/\'/g, '\\\'')}', '${book.author.replace(/\'/g, '\\\'')}', '${book.cover_image || ''}')">
                                        <i class="fas fa-cart-plus me-1"></i>Add to Cart
                                    </button>` : 
                                    '<span class="text-muted">Not available for purchase</span>'
                                }
                            </div>
                        </div>
                    </div>
                `;
                
                this.showModal('bookModal');
            }
        } catch (error) {
            this.showAlert('Failed to load book details', 'danger');
        }
    }

    async addBookToCartFromDetails(bookId, title, author, cover_image) {
        if (!this.currentUser) {
            this.showAlert('Please login to add books to cart', 'warning');
            return;
        }

        this.addToCart(bookId, title, author, cover_image);
        this.hideModal('bookModal');
        this.showAlert('Book added to cart! Proceed to cart for checkout.', 'success');
    }

    // New method to process payment with backend
    async processPayment(amount) {
        try {
            const response = await fetch('/api/payment/create-payment-intent', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}` // Assuming authorization is needed for payment initiation
                },
                body: JSON.stringify({ amount })
            });
            const data = await response.json();
            if (response.ok) {
                return data;
            } else {
                this.showAlert(data.message || 'Failed to create payment intent', 'danger');
                return {};
            }
        } catch (error) {
            console.error('Error processing payment:', error);
            this.showAlert('Network error during payment processing.', 'danger');
            return {};
        }
    }

    // User's Books Management (Now My Orders)
    async loadMyBooks() {
        if (!this.currentUser) return;

        try {
            const response = await fetch('/api/transactions/my-transactions', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.displayMyBooks(data.transactions);
            }
        } catch (error) {
            console.error('Failed to load user books:', error);
        }
    }

    displayMyBooks(transactions) {
        const container = document.getElementById('myBooksContainer');
        
        if (transactions.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4">
                    <i class="fas fa-book-open fa-2x text-muted mb-3"></i>
                    <h5>No books borrowed yet</h5>
                    <p class="text-muted">Start exploring our collection!</p>
                </div>
            `;
            return;
        }

        container.innerHTML = transactions.map(transaction => {
            // Use moment.js for consistent date display
            const purchaseDate = moment(transaction.issue_date).format('YYYY-MM-DD');
            const deliveryDate = moment(transaction.due_date).format('YYYY-MM-DD');
            const isOverdue = moment(transaction.due_date).isBefore(moment(), 'day') && transaction.status === 'issued';
            
            let statusBadge = '';
            let actionButton = '';

            switch (transaction.status) {
                case 'issued': // Now means 'purchased' or 'pending delivery'
                    statusBadge = `<span class="badge bg-warning">Processing</span>`;
                    actionButton = `<button class="btn btn-primary btn-sm" onclick="app.trackOrder(${transaction.id})">
                                        <i class="fas fa-truck me-1"></i>Track Order
                                    </button>`; // New action for tracking
                    break;
                case 'returned': // Now means 'delivered' or 'completed'
                    statusBadge = `<span class="badge bg-success">Delivered</span>`;
                    break;
                case 'overdue': // Still used for conceptual 'overdue' if not delivered by due_date
                    statusBadge = `<span class="badge bg-danger">Delayed/Problem</span>`;
                    break;
                default:
                    statusBadge = `<span class="badge bg-secondary">${transaction.status}</span>`;
            }
            
            return `
                <div class="card mb-3">
                    <div class="card-body">
                        <div class="row align-items-center">
                            <div class="col-md-2">
                                <img src="${transaction.cover_image || 'https://via.placeholder.com/100x150?text=No+Cover'}" 
                                     class="img-fluid rounded" alt="${transaction.title}">
                            </div>
                            <div class="col-md-6">
                                <h5 class="card-title">${transaction.title}</h5>
                                <p class="card-text text-muted">by ${transaction.author}</p>
                                <p class="card-text">
                                    <small class="text-muted">
                                        <strong>Purchase Date:</strong> ${purchaseDate}<br>
                                        <strong>Estimated Delivery:</strong> ${deliveryDate}
                                    </small>
                                </p>
                            </div>
                            <div class="col-md-2">
                                ${statusBadge}
                            </div>
                            <div class="col-md-2">
                                ${actionButton}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Stats and Updates
    async updateStats() {
        try {
            const response = await fetch('/api/books');
            const data = await response.json();

            if (response.ok) {
                const totalBooks = data.pagination?.totalBooks || 0;
                const availableBooks = data.books?.reduce((sum, book) => sum + book.available_quantity, 0) || 0;
                
                document.getElementById('totalBooks').textContent = totalBooks;
                document.getElementById('availableBooks').textContent = availableBooks;
            }
        } catch (error) {
            console.error('Failed to update stats:', error);
        }
    }

    // Order Tracking (Placeholder)
    trackOrder(transactionId) {
        this.showAlert(`Tracking for order ID: ${transactionId} - This is a placeholder for actual tracking functionality.`, 'info');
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

    scrollToSection(sectionId) {
        const section = document.getElementById(sectionId);
        if (section) {
            section.scrollIntoView({ behavior: 'smooth' });
        }
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new LibraryApp();
});
